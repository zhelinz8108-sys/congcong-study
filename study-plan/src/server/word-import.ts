import "server-only";
import { RequestTooLarge } from "@/server/bounded-body";
import { randomUUID } from "node:crypto";
import { withStudyParent } from "@/server/study-writes";

export const MAX_WORD_ROWS = 10_000;

export function wordKey(word: string) {
  return word.normalize("NFKC").toLowerCase().replace(/[’‘]/g, "'").trim().replace(/\s+/g, " ");
}

export function parseImportRows(json: string) {
  const rows: unknown = JSON.parse(json);
  if (!Array.isArray(rows)) return null;
  if (rows.length > MAX_WORD_ROWS) throw new RequestTooLarge();
  const seen = new Set<string>();
  const words = [];
  for (const row of rows) {
    if (typeof row?.word !== "string" || !row.word.trim() || typeof row.meaning !== "string" ||
        (row.phonetic != null && typeof row.phonetic !== "string")) return null;
    const key = wordKey(row.word);
    if (seen.has(key)) continue;
    seen.add(key);
    words.push({
      id: randomUUID(), key, word: row.word.trim(),
      meaning: row.meaning.trim(), phonetic: row.phonetic?.trim() ?? "",
    });
  }
  return { total: rows.length, words };
}

export async function importWords(subjectId: string, input: NonNullable<ReturnType<typeof parseImportRows>>) {
  return withStudyParent("subject", subjectId, async client => {
    // Same spelling normalization as the graded wordbooks. A single bind value
    // avoids a parameter per cell and preserves the order of the preview.
    const inserted = await client.query(`
      WITH existing AS (
        SELECT lower(btrim(regexp_replace(translate(normalize(word, NFKC), '’‘', chr(39) || chr(39)),
                     '[[:space:]]+', ' ', 'g'))) AS spelling, sort_order
        FROM study_words WHERE subject_id = $1
      )
      INSERT INTO study_words (id, subject_id, word, phonetic, meaning, sort_order)
      SELECT item->>'id', $1, item->>'word', item->>'phonetic', item->>'meaning',
             COALESCE((SELECT MAX(sort_order) FROM existing), 0) + ROW_NUMBER() OVER (ORDER BY position)
      FROM jsonb_array_elements($2::jsonb) WITH ORDINALITY AS incoming(item, position)
      WHERE NOT EXISTS (SELECT 1 FROM existing WHERE spelling = item->>'key')
    `, [subjectId, JSON.stringify(input.words)]);
    return { imported: inserted.rowCount ?? 0, total: input.total };
  });
}
