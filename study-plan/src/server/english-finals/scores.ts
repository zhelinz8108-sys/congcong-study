import "server-only";
import { pool } from "@/lib/db";
import { ensureCloudProgressSchema } from "@/lib/cloud-progress-schema";
import { examRevision, gradesByBlank, type FinalScore } from "@/lib/english-finals";

const prefix = `english:finals:score:v${examRevision}:`;
type ScoreRow = { scope: string; payload: {
  paper: number; objective: number; writing: number | null; perBlank?: boolean; verifiedCredit?: FinalScore["verifiedCredit"];
}; updated_at: Date };

function fromRow(row: ScoreRow): FinalScore {
  const { paper, objective, writing } = row.payload;
  return { paper, objective, writing, attemptId: row.scope.slice(row.scope.lastIndexOf(":") + 1),
    submittedAt: row.updated_at.toISOString(),
    ...(gradesByBlank(paper) && !row.payload.perBlank && {
      pendingRegrade: true, verifiedCredit: row.payload.verifiedCredit,
    }) };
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

export async function saveFinalScore(profile: string, paper: number, attemptId: string, objective: number,
  writing: number | null, previousObjective?: number) {
  await ensureCloudProgressSchema();
  const scope = prefix + paper + ":" + attemptId;
  if (gradesByBlank(paper)) {
    // Only one upgrade of an old score, guarded by BOTH server calculations.
    // If a teacher already verified part of a paper, match the browser against
    // the original total. The full regrade replaces the interim total, so it
    // never adds the same points twice. A lower result needs manual review.
    const payload = JSON.stringify({ paper, objective, writing, perBlank: true });
    const { rows } = await pool.query<ScoreRow>(
      `INSERT INTO student_cloud_state AS old (student_id,scope,payload) VALUES ($1,$2,$3::jsonb)
       ON CONFLICT(student_id,scope) DO UPDATE SET payload =
         CASE WHEN old.payload ? 'perBlank' THEN old.payload
              ELSE old.payload || jsonb_build_object('previousObjective',
                       COALESCE(old.payload->'previousObjective', old.payload->'objective'),
                       'objective', EXCLUDED.payload->'objective', 'perBlank', true) END
       WHERE old.payload->'paper' = EXCLUDED.payload->'paper' AND (
         (old.payload->'perBlank' = 'true'::jsonb AND old.payload->'objective' = EXCLUDED.payload->'objective')
         OR (NOT (old.payload ? 'perBlank')
             AND COALESCE(old.payload->'previousObjective', old.payload->'objective') = to_jsonb($4::numeric)
             AND (old.payload->>'objective')::numeric <= (EXCLUDED.payload->>'objective')::numeric))
       RETURNING scope,payload,updated_at`, [profile, scope, payload, previousObjective ?? null]);
    return rows[0] ? fromRow(rows[0]) : null;
  }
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
