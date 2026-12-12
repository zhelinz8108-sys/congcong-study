import "server-only";
import { getLocalReviewedWord } from "@/lib/local-english-backup";
import { localDataFallbackAllowed } from "@/lib/local-fallback";
import { sm2 } from "@/lib/sm2";
import type { Word } from "@/lib/types";
import { withStudyTransaction } from "@/server/study-writes";

type ReviewState = Pick<Word, "id" | "interval" | "repetitions" | "ease_factor">;

export async function reviewWord(wordId: string, quality: number) {
  let found = false;
  try {
    const updated = await withStudyTransaction(async client => {
      // The original and archived ids must lock the same live word.
      const { rows: [word] } = await client.query<ReviewState>(`
        SELECT id, interval, repetitions, ease_factor FROM study_words
        WHERE id = COALESCE((SELECT kept_word_id FROM graded_wordbook_archive WHERE word_id = $1), $1)
        FOR UPDATE
      `, [wordId]);
      if (!word) return null;
      found = true;
      const next = sm2({ ...word, quality });
      // sm2 formats UTC without an offset. Preserve that instant in any database timezone.
      const { rows: [saved] } = await client.query<Word>(`
        UPDATE study_words
        SET interval = $2, repetitions = $3, ease_factor = $4, next_review = $5,
            last_review = clock_timestamp(), mastered = $6
        WHERE id = $1 RETURNING *
      `, [word.id, next.interval, next.repetitions, next.ease_factor, next.next_review + "Z", next.mastered]);
      if (!saved) throw new Error("Word review update returned no row");
      return saved;
    });
    if (updated || !localDataFallbackAllowed()) return updated;
  } catch (error) {
    // Local previews are for offline reads only. Never mask a failed write or commit.
    if (found || !localDataFallbackAllowed()) throw error;
    const local = await getLocalReviewedWord(wordId, quality);
    if (!local) throw error;
    return local;
  }
  return getLocalReviewedWord(wordId, quality);
}
