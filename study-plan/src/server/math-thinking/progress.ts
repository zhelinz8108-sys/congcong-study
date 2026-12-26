import "server-only";
import { pool } from "@/lib/db";
import type { Check, History, Track } from "@/lib/math-thinking";
import { getTrack } from "@/lib/math-thinking";
import { bank, evaluate, ResponseError } from "./bank";

type Row = {
  track: Track;
  item: number;
  first_values: string[];
  latest: string[];
  revision: number;
  reflection: Check | null;
};
const result = (r: Row) => evaluate(bank[r.track][r.item], r.latest, r.first_values, r.revision, r.reflection);

// Fetching a lesson or a deployment probe is read-only, even on a new installation.
export async function history(student: string, track?: Track) {
  const byTopic: Partial<Record<Track, History>> = {};
  try {
    const { rows } = await pool.query<Row>(
      `SELECT track,item,first_values,latest,revision,reflection
      FROM math_thinking_v1 WHERE student_id=$1 AND ($2::text IS NULL OR track=$2)`,
      [student, track ?? null],
    );
    for (const r of rows) {
      if (getTrack(r.track) && bank[r.track][r.item]) (byTopic[r.track] ??= {})[r.item] = result(r);
    }
    return byTopic;
  } catch (error) {
    if ((error as { code?: string }).code === "42P01") return byTopic;
    throw error;
  }
}

let ready: Promise<void> | undefined;
async function ensureTable() {
  ready ??= (async () => {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(hashtextextended('math_thinking_v1',0))");
      await client.query(`CREATE TABLE IF NOT EXISTS math_thinking_v1 (
        student_id text NOT NULL,track text NOT NULL,item smallint NOT NULL,
        first_values jsonb NOT NULL,latest jsonb NOT NULL,revision integer NOT NULL,
        reflection text CHECK (reflection IN ('mastered','review')),
        updated_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(student_id,track,item))`);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  })().catch((error) => {
    ready = undefined;
    throw error;
  });
  return ready;
}
export class Conflict extends Error {}
export async function save(
  student: string,
  track: Track,
  item: number,
  revision: number,
  input: string[] | Check,
) {
  if (typeof input === "string" && (!revision || !bank[track][item].rubric))
    throw new ResponseError("请先提交需要自评的题目。");
  await ensureTable();
  const args = [student, track, item];
  // A retry updates only the latest work. A second tab cannot replace the first attempt.
  const { rows } =
    typeof input === "string"
      ? await pool.query<Row>(
          `UPDATE math_thinking_v1 SET reflection=$5, revision=revision+1,updated_at=now()
      WHERE student_id=$1 AND track=$2 AND item=$3 AND revision=$4 RETURNING *`,
          [...args, revision, input],
        )
      : revision === 0
        ? await pool.query<Row>(
            `INSERT INTO math_thinking_v1(student_id,track,item,first_values,latest,revision)
      VALUES($1,$2,$3,$4::jsonb,$4::jsonb,1) ON CONFLICT DO NOTHING RETURNING *`,
            [...args, JSON.stringify(input)],
          )
        : await pool.query<Row>(
            `UPDATE math_thinking_v1 SET latest=$5::jsonb,reflection=NULL,revision=revision+1,updated_at=now()
      WHERE student_id=$1 AND track=$2 AND item=$3 AND revision=$4 RETURNING *`,
            [...args, revision, JSON.stringify(input)],
          );
  if (!rows[0]) throw new Conflict();
  return result(rows[0]);
}
