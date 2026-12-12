import "server-only";
import { pool } from "@/lib/db";
import type { Material, Subject, Unit, Word } from "@/lib/types";

type Counts = { unassignedCount: number; totalWords: number; dueCount: number; masteredCount: number };
type SubjectQuery = { metaOnly: boolean; summaryOnly: boolean; includeUnits: boolean; listeningSource: boolean };

// Return one row per subject instead of transferring the word list to count it.
// The optional breakdown includes only the unit ids and their counts. Ungrouped
// words must contribute to the totals, too.
async function readSummary(id: string, includeUnits: boolean) {
  const { rows: [subject] } = await pool.query<Subject & Counts & { by_unit: Record<string, number> | null }>(`
    WITH counts AS (
      SELECT CASE WHEN $2::boolean THEN unit_id END AS unit_id, COUNT(*) AS total,
             COUNT(*) FILTER (WHERE unit_id IS NULL) AS unassigned,
             COUNT(*) FILTER (WHERE next_review <= CURRENT_TIMESTAMP) AS due,
             COUNT(*) FILTER (WHERE mastered >= 1) AS mastered
      FROM study_words WHERE subject_id = $1
      GROUP BY 1
    )
    SELECT s.*,
           CASE WHEN $2 THEN 0 ELSE (SELECT COUNT(*)::int FROM study_units WHERE subject_id = $1) END AS unit_count,
           totals.*
    FROM study_subjects s
    CROSS JOIN (
      SELECT COALESCE(SUM(total), 0)::int AS "totalWords",
             COALESCE(SUM(unassigned), 0)::int AS "unassignedCount",
             COALESCE(SUM(due), 0)::int AS "dueCount",
             COALESCE(SUM(mastered), 0)::int AS "masteredCount",
             jsonb_object_agg(unit_id, total) FILTER (WHERE unit_id IS NOT NULL) AS by_unit
      FROM counts
    ) totals
    WHERE s.id = $1
  `, [id, includeUnits]);
  if (!subject) return null;
  const { by_unit: byUnit, ...summary } = subject;
  if (!includeUnits) return { ...summary, units: [] };

  const units = (await readUnits(id)).map(unit => ({
    ...unit,
    word_count: byUnit && Object.hasOwn(byUnit, unit.id) ? byUnit[unit.id] : 0,
  }));
  return { ...summary, unit_count: units.length, units };
}

async function readUnits(subjectId: string) {
  const { rows } = await pool.query<Unit>(
    "SELECT * FROM study_units WHERE subject_id = $1 ORDER BY sort_order, created_at, id",
    [subjectId],
  );
  return rows;
}

// pg returns actual Date objects for timestamptz. Comparing a Date to an ISO
// string directly always yields false, so normalize both sides to milliseconds.
function wordCounts(words: Word[]): Counts {
  const now = Date.now();
  let dueCount = 0;
  let unassignedCount = 0;
  let masteredCount = 0;
  for (const word of words) {
    if (word.unit_id === null) unassignedCount++;
    if (new Date(word.next_review).getTime() <= now) dueCount++;
    if (word.mastered >= 1) masteredCount++;
  }
  return { totalWords: words.length, dueCount, masteredCount, unassignedCount };
}

function byUnit<T extends { unit_id: string | null }>(rows: T[]) {
  const groups: Record<string, T[]> = Object.create(null);
  for (const row of rows) {
    if (row.unit_id) (groups[row.unit_id] ??= []).push(row);
  }
  return groups;
}

export async function readSubject(id: string, options: SubjectQuery) {
  if (!options.metaOnly && options.summaryOnly) return readSummary(id, options.includeUnits);
  const { rows: [subject] } = await pool.query<Subject>("SELECT * FROM study_subjects WHERE id = $1", [id]);
  if (!subject || options.metaOnly) return subject ?? null;

  // All three queries are ordered by the database. Primary keys are unique,
  // including the archived occurrences restored by study_sentence_words.
  const relation = options.listeningSource ? "study_sentence_words" : "study_words";
  const [units, { rows: words }, { rows: materials }, { getSentenceText }] = await Promise.all([
    readUnits(id),
    pool.query<Word>(`SELECT * FROM ${relation} WHERE subject_id = $1 ORDER BY sort_order, created_at, id`, [id]),
    pool.query<Material>(`
      SELECT m.* FROM study_materials m
      JOIN study_units u ON u.id = m.unit_id
      WHERE u.subject_id = $1 ORDER BY m.sort_order, m.created_at, m.id
    `, [id]),
    import("@/lib/sentences"),
  ]);
  const wordsByUnit = byUnit(words);
  const materialsByUnit = byUnit(materials);
  return {
    ...subject,
    ...wordCounts(words),
    units: units.map(unit => {
      const unitWords = wordsByUnit[unit.id] ?? [];
      const unitMaterials = materialsByUnit[unit.id] ?? [];
      const title = unitMaterials.find(item => item.file_type === "audio" && item.name)?.name;
      return {
        ...unit,
        words: unitWords,
        materials: unitMaterials,
        word_count: unitWords.length,
        sentenceText: getSentenceText(unit.name, unit.group_name) ?? (title ? { english: title, chinese: "" } : null),
      };
    }),
  };
}

export async function readUnitContent(ids: string[]) {
  const args = [[...new Set(ids)]];
  const [words, materials] = await Promise.all([
    pool.query<Word>("SELECT * FROM study_words WHERE unit_id = ANY($1::text[]) ORDER BY sort_order, created_at, id", args),
    pool.query<Material>("SELECT * FROM study_materials WHERE unit_id = ANY($1::text[]) ORDER BY sort_order, created_at, id", args),
  ]);
  return { wordsByUnit: byUnit(words.rows), materialsByUnit: byUnit(materials.rows) };
}

export async function readVocabulary(id: string, unassignedOnly = false) {
  // This view contains one row per active word plus its historical id aliases.
  const { rows: words } = await pool.query<Word>(
    `SELECT * FROM study_vocabulary_words WHERE subject_id = $1
     ${unassignedOnly ? "AND unit_id IS NULL" : ""}
     ORDER BY sort_order, created_at DESC, id`,
    [id],
  );
  return { words, dueCount: wordCounts(words).dueCount };
}
