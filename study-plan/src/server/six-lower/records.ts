import "server-only";
import { pool } from "@/lib/db";
import {
  questionAnswered,
  type ExamState,
  type ExamValues,
} from "@/lib/math-final-exams";
import type { Series, LowerRecord } from "@/lib/six-lower";
import { prefix } from "@/lib/six-lower";
import {
  gradeExam,
  type ExamGrade,
  type ExamPaper,
} from "../math-final-grading";

type Row = {
  answers: ExamValues;
  grade: ExamGrade | null;
  revision: number;
  submitted_at: Date | null;
};
export type Location = {
  student: string;
  edition: 1 | 2 | 3 | 4;
  series: Series;
  book: number;
  item: number;
};
const ids = (v: Location) => [v.student, v.series, v.book, v.item];
// Keep old drafts and their original grading keys together, including writes
// from a v1 tab left open during deployment. Never rename or rewrite v1 rows.
type Edition = Location["edition"];
const table = (edition: Edition) =>
  (["math_six_lower_v1", "math_six_lower_v2", "math_six_lower_v3", "math_six_lower_v4"] as const)[edition - 1];
const select = (edition: Edition) =>
  `SELECT answers,grade,revision,submitted_at FROM ${table(edition)}
 WHERE student_id=$1 AND series=$2 AND book=$3 AND item=$4`;
const storage: Partial<Record<Edition, Promise<void>>> = {};
function prepare(edition: Edition) {
  return (storage[edition] ??= pool
    .query(
      `CREATE TABLE IF NOT EXISTS ${table(edition)} (
 student_id text NOT NULL, series text NOT NULL, book smallint NOT NULL, item smallint NOT NULL,
 answers jsonb NOT NULL, revision integer NOT NULL, answered smallint NOT NULL,
 grade jsonb, submitted_at timestamptz,
 PRIMARY KEY(student_id,series,book,item),
 CHECK((series='practice' AND book BETWEEN 1 AND 7 AND item BETWEEN 1 AND 100)
 OR (series IN ('midterm','final') AND book BETWEEN 1 AND 20 AND item=0)),
 CHECK((grade IS NULL)=(submitted_at IS NULL)))`,
    )
    .then(() => {})
    .catch((e) => {
      delete storage[edition];
      throw e;
    }));
}
export function state(row: Row | undefined, paper: ExamPaper): ExamState {
  if (!row) return { values: {}, revision: 0 };
  const data: ExamState = { values: row.answers, revision: row.revision };
  if (row.submitted_at && row.grade) {
    const grade = row.grade;
    data.submittedAt = row.submitted_at.toISOString();
    data.score = grade.score;
    data.marks = paper.keys.map((v, i) => ({
      correct: grade.correct[i],
      answer: v.answer,
      fieldAnswers: v.values,
      explanation: v.explanation,
      figure: v.figure,
    }));
  }
  return data;
}
function missing(e: unknown) {
  return (e as { code?: string })?.code === "42P01";
}
export async function readRecord(v: Location, paper: ExamPaper) {
  try {
    return state((await pool.query<Row>(select(v.edition), ids(v))).rows[0], paper);
  } catch (e) {
    if (missing(e)) return state(undefined, paper);
    throw e;
  }
}
type Listed = LowerRecord & { edition: Edition };
export async function listRecords(student: string, edition?: Edition): Promise<Listed[]> {
  if (edition === undefined) {
    // A student keeps each paper or exercise they started before the revision.
    // Count it once, even if two browser tabs started different editions.
    const [prior, current, choices] = await Promise.all([listRecords(student, 2), listRecords(student, 3), listRecords(student, 4)]);
    const rows = new Map<string, Listed>();
    for (const row of [...current, ...prior, ...choices]) {
      rows.set([row.series, row.book, row.item].join(":"), row);
    }
    return [...rows.values()].sort((a, b) => a.book - b.book || a.item - b.item);
  }
  try {
    return (
      await pool.query<LowerRecord>(
        `SELECT series, book, item, answered, (grade->>'score')::int AS score
 FROM ${table(edition)} WHERE student_id=$1
 AND (submitted_at IS NOT NULL OR answers <> '{}'::jsonb)
 ORDER BY series,book,item`,
        [student],
      )
    ).rows.map((row) => ({ ...row, edition }));
  } catch (e) {
    if (missing(e)) return [];
    throw e;
  }
}
export class Conflict extends Error {
  constructor(public current: ExamState) {
    super("其他设备更新了作答。");
  }
}
export async function save(
  v: Location,
  paper: ExamPaper,
  values: ExamValues,
  revision: number,
  submit: boolean,
) {
  await prepare(v.edition);
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
      `six-lower:v${v.edition}:` + ids(v).join(":"),
    ]);
    const prior = (await c.query<Row>(select(v.edition), ids(v))).rows[0];
    if (prior?.submitted_at) {
      await c.query("COMMIT");
      return state(prior, paper);
    }
    if ((prior?.revision ?? 0) !== revision)
      throw new Conflict(state(prior, paper));
    const grade = submit ? gradeExam(paper, values) : null;
    const answered = paper.questions.filter((q) =>
      questionAnswered(q, values),
    ).length;
    const row = await c.query<Row>(
      `INSERT INTO ${table(v.edition)}(student_id,series,book,item,answers,revision,answered,grade,submitted_at)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8,CASE WHEN $9 THEN now() END)
   ON CONFLICT(student_id,series,book,item) DO UPDATE SET answers=EXCLUDED.answers,revision=EXCLUDED.revision,answered=EXCLUDED.answered,
   grade=EXCLUDED.grade,submitted_at=EXCLUDED.submitted_at RETURNING *`,
      [
        ...ids(v),
        JSON.stringify(values),
        revision + 1,
        answered,
        grade ? JSON.stringify(grade) : null,
        submit,
      ],
    );
    if (submit && v.series !== "practice") {
      const event = await c.query(
        "INSERT INTO practice_rounds(student_id,activity,session_key,answered,due_at) VALUES($1,$2,$3,50,now()) RETURNING id",
        [
          v.student,
          (v.edition === 1 ? "六下数学原版 · " : "六下数学 · ") + prefix(v.series, v.book),
          `six-lower:v${v.edition}:` + v.series + ":" + v.book,
        ],
      );
      await c.query(
        "UPDATE practice_rounds SET finished_at=now() WHERE id=$1",
        [event.rows[0].id],
      );
    }
    await c.query("COMMIT");
    return state(row.rows[0], paper);
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
