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
  series: Series;
  book: number;
  item: number;
};
const ids = (v: Location) => [v.student, v.series, v.book, v.item];
const select = `SELECT answers,grade,revision,submitted_at FROM math_six_lower_v1
 WHERE student_id=$1 AND series=$2 AND book=$3 AND item=$4`;
let storage: Promise<void> | undefined;
function prepare() {
  storage ??= pool
    .query(
      `CREATE TABLE IF NOT EXISTS math_six_lower_v1 (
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
      storage = undefined;
      throw e;
    });
  return storage;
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
    return state((await pool.query<Row>(select, ids(v))).rows[0], paper);
  } catch (e) {
    if (missing(e)) return state(undefined, paper);
    throw e;
  }
}
export async function listRecords(student: string): Promise<LowerRecord[]> {
  try {
    return (
      await pool.query<LowerRecord>(
        `SELECT series, book, item, answered, (grade->>'score')::int AS score
 FROM math_six_lower_v1 WHERE student_id=$1 ORDER BY series,book,item`,
        [student],
      )
    ).rows;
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
  await prepare();
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
      "six-lower:v1:" + ids(v).join(":"),
    ]);
    const prior = (await c.query<Row>(select, ids(v))).rows[0];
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
      `INSERT INTO math_six_lower_v1(student_id,series,book,item,answers,revision,answered,grade,submitted_at)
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
          "六下数学 · " + prefix(v.series, v.book),
          "six-lower:v1:" + v.series + ":" + v.book,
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
