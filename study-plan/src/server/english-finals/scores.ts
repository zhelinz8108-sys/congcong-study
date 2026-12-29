import "server-only";
import { pool } from "@/lib/db";
import { ensureCloudProgressSchema } from "@/lib/cloud-progress-schema";
import { examRevision, type FinalScore } from "@/lib/english-finals";

const prefix = `english:finals:score:v${examRevision}:`;
type ScoreRow = { scope: string; payload: { paper: number; objective: number; writing: number | null }; updated_at: Date };

function fromRow(row: ScoreRow): FinalScore {
  return { ...row.payload, attemptId: row.scope.slice(row.scope.lastIndexOf(":") + 1), submittedAt: row.updated_at.toISOString() };
}

export async function readFinalScores(profile: string, paper?: number): Promise<FinalScore[]> {
  try {
    // New submissions take precedence over imported, undated browser records.
    // updated_at is the submission time; editing a writing mark never reorders attempts.
    const { rows } = await pool.query<ScoreRow>(
      `SELECT DISTINCT ON (payload->>'paper') scope, payload, updated_at FROM student_cloud_state
       WHERE student_id=$1 AND scope LIKE $2
       ORDER BY payload->>'paper', (scope LIKE '%:legacy'), updated_at DESC, scope DESC`,
      [profile, prefix + (paper ? paper + ":" : "") + "%"]);
    return rows.map(fromRow);
  } catch (error) {
    if ((error as { code?: string }).code === "42P01") return [];
    throw error;
  }
}

export async function saveFinalScore(profile: string, paper: number, attemptId: string, objective: number, writing: number | null) {
  await ensureCloudProgressSchema();
  const scope = prefix + paper + ":" + attemptId;
  const payload = JSON.stringify({ paper, objective, writing });
  // The server calculates the objective mark. On retry only the writing assessment
  // can change, and only if this is the same objective submission.
  const { rows } = await pool.query<ScoreRow>(
    `INSERT INTO student_cloud_state (student_id,scope,payload) VALUES ($1,$2,$3::jsonb)
     ON CONFLICT(student_id,scope) DO UPDATE SET payload=EXCLUDED.payload
       WHERE student_cloud_state.payload->>'objective'=EXCLUDED.payload->>'objective'
         AND ($4::boolean OR student_cloud_state.payload->'writing'='null'::jsonb)
     RETURNING scope,payload,updated_at`, [profile, scope, payload, attemptId !== "legacy"]);
  return rows[0] ? fromRow(rows[0]) : null;
}
