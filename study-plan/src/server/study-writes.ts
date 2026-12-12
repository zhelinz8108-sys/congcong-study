import "server-only";
import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { pool } from "@/lib/db";
import type { Material, Unit, Word } from "@/lib/types";

export async function withStudyTransaction<T>(write: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  let discard = false;
  try {
    await client.query("BEGIN");
    const result = await write(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch { discard = true; }
    throw error;
  } finally {
    client.release(discard);
  }
}

// Lock the parent before reading a child's position, even for empty collections.
// At READ COMMITTED the next statement sees the preceding writer's commit.
export async function withStudyParent<T>(
  parent: "subject" | "unit",
  id: string,
  write: (client: PoolClient) => Promise<T>,
): Promise<T | null> {
  return withStudyTransaction(async client => {
    const lock = parent === "subject"
      ? "SELECT id FROM study_subjects WHERE id = $1 FOR UPDATE"
      : "SELECT id FROM study_units WHERE id = $1 FOR UPDATE";
    const { rows } = await client.query(lock, [id]);
    return rows.length ? write(client) : null;
  });
}

export function addUnit(subjectId: string, name: string) {
  return withStudyParent("subject", subjectId, async client => {
    const { rows } = await client.query<Unit>(`
      INSERT INTO study_units (id, subject_id, name, sort_order)
      SELECT $1, $2, $3, COALESCE(MAX(sort_order), 0) + 1
      FROM study_units WHERE subject_id = $2 RETURNING *
    `, [randomUUID(), subjectId, name]);
    return rows[0];
  });
}

export function addWord(input: Pick<Word, "subject_id" | "unit_id" | "word" | "phonetic" | "meaning" | "example">) {
  return withStudyParent("subject", input.subject_id, async client => {
    if (input.unit_id !== null) {
      const unit = await client.query(
        "SELECT id FROM study_units WHERE id = $1 AND subject_id = $2 FOR SHARE",
        [input.unit_id, input.subject_id],
      );
      if (!unit.rows.length) return null;
    }
    const { rows } = await client.query<Word>(`
      INSERT INTO study_words (id, subject_id, unit_id, word, phonetic, meaning, example, sort_order)
      SELECT $1, $2, $3, $4, $5, $6, $7, COALESCE(MAX(sort_order), 0) + 1
      FROM study_words WHERE subject_id = $2 RETURNING *
    `, [randomUUID(), input.subject_id, input.unit_id, input.word, input.phonetic, input.meaning, input.example]);
    return rows[0];
  });
}

export function addMaterial(input: Pick<Material, "unit_id" | "name" | "file_path" | "file_type" | "file_size">) {
  return withStudyParent("unit", input.unit_id, async client => {
    const { rows } = await client.query<Material>(`
      INSERT INTO study_materials (id, unit_id, name, file_path, file_type, file_size, sort_order)
      SELECT $1, $2, $3, $4, $5, $6, COALESCE(MAX(sort_order), 0) + 1
      FROM study_materials WHERE unit_id = $2 RETURNING *
    `, [randomUUID(), input.unit_id, input.name, input.file_path, input.file_type, input.file_size]);
    return rows[0];
  });
}
