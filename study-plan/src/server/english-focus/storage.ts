import "server-only";
import { pool } from "@/lib/db";
import { ensureCloudProgressSchema } from "@/lib/cloud-progress-schema";
import { focusTitle, type Book, type Entry } from "@/lib/english-focus";
import type { Module } from "./bank";
import { applyEntries } from "./grade";

const prefix = "english:focus:v1:";
export async function loadBooks(profile: string, code?: string) {
  // Page requests also run during read-only preflight. Only the first
  // submission may initialise storage on an empty installation.
  const table = await pool.query<{ present: boolean }>(
    "SELECT to_regclass('student_cloud_state') IS NOT NULL AS present",
  );
  const books: Record<string, Book> = {};
  if (!table.rows[0].present) return books;
  const { rows } = await pool.query<{ scope: string; payload: Book }>(
    "SELECT scope, payload FROM student_cloud_state WHERE student_id=$1 AND scope LIKE $2",
    [profile, prefix + (code ?? "%")],
  );
  for (const row of rows) {
    const id = row.scope.slice(prefix.length);
    if (focusTitle(id)) books[id] = row.payload;
  }
  return books;
}

export async function submitFocus(
  profile: string,
  code: string,
  source: Module,
  entries: Entry[],
  test: boolean,
) {
  await ensureCloudProgressSchema();
  const client = await pool.connect();
  const args = [profile, prefix + code];
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [
      JSON.stringify(["progress", ...args]),
    ]);
    const result = await client.query(
      "SELECT payload FROM student_cloud_state WHERE student_id=$1 AND scope=$2 FOR UPDATE",
      args,
    );
    const book = applyEntries(source, result.rows[0]?.payload ?? {}, entries, Date.now(), test);
    await client.query(
      `INSERT INTO student_cloud_state (student_id, scope, payload) VALUES ($1,$2,$3::jsonb)
      ON CONFLICT(student_id,scope) DO UPDATE SET payload=EXCLUDED.payload, updated_at=NOW()`,
      [...args, JSON.stringify(book)],
    );
    await client.query("COMMIT");
    return book;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
