import "server-only";
import { brotliDecompressSync } from "node:zlib";
import type { PoolClient } from "pg";
import { pool } from "@/lib/db";
import originalAsset from "@/data/math-final-original.json";
import assessmentAsset from "@/data/math-final-assessment.json";
import { examEdition, examTitle, isSourceExam, sourceExamIds, finalExamOrder, finalExamNames, hasOriginalExam, isSprintExam, questionAnswered, type ExamState, type ExamValues, type ExamSummary } from "@/lib/math-final-exams";
import { halfChoicePaper } from "./math-final-choices";
import { readReviewFile, sourceAssessment } from "./grade-six-reviews";
import { gradeExam, type ExamGrade, type ExamPaper } from "./math-final-grading";

// The previous edition only contains papers 11–30. Keep its keys paired
// with its submissions, even after the main set and PDFs are replaced.
const books = new Map<string, Promise<ExamPaper[]>>();
const choiceBooks = new Map<number, ExamPaper>();
export async function getExamPaper(number: number, legacy = false, prior = false) {
  const original = hasOriginalExam(number) && legacy;
  const imported = isSourceExam(number);
  const asset = imported ? sourceAssessment() : original ? originalAsset : assessmentAsset;
  const offset = imported ? 40 : original ? 10 : 0;
  let book = books.get(asset.id);
  if (!book) {
    book = readReviewFile(asset).then(bytes => {
      const papers: ExamPaper[] = JSON.parse(brotliDecompressSync(bytes, { maxOutputLength: imported ? 16_000_000 : 5_000_000 }).toString("utf8"));
      if (papers.length !== (imported ? sourceExamIds.length : original ? 20 : finalExamNames.length) || papers.some(p => p.questions.length !== 50 || p.keys.length !== 50)) {
        throw new Error("Invalid final exam edition");
      }
      return papers;
    }).catch(error => { books.delete(asset.id); throw error; });
    books.set(asset.id, book);
  }
  const source = (await book)[number - 1 - offset];
  if (examEdition(number, legacy, prior) !== 5) return source;
  if (!choiceBooks.has(number)) choiceBooks.set(number, halfChoicePaper(source, number));
  return choiceBooks.get(number)!;
}

// Only fixed SQL identifiers are used. Old releases can continue to read
// the original table during rollout or rollback without seeing new answers.
function examTable(number: number, legacy: boolean, prior = false) {
  if (isSourceExam(number)) return number <= 44 ? "math_final_papers_v6" : "math_final_papers_v7";
  if (examEdition(number, legacy, prior) === 5) return "math_final_papers_v5";
  return examEdition(number, legacy, prior) === 4 ? "math_final_papers_v4" : "math_final_papers";
}

type RecordRow = { paper: number; answers: ExamValues; revision: number; grade: ExamGrade | null; submitted_at: Date | null };
type SummaryRow = Pick<ExamSummary, "paper" | "score">;
function missingTable(error: unknown) { return (error as { code?: string })?.code === "42P01"; }
async function summaries(student: string, includeProgress: boolean, first: number, last: number, legacy: boolean, prior = false): Promise<ExamSummary[]> {
  try {
    const { rows } = await pool.query<SummaryRow & { draft: ExamValues | null }>(
      `SELECT paper, (grade->>'score')::int AS score, CASE WHEN $2::boolean AND grade IS NULL THEN answers END AS draft
       FROM ${examTable(first, legacy, prior)} WHERE student_id=$1 AND paper BETWEEN $3 AND $4 ORDER BY paper`, [student, includeProgress, first, last]);
    return Promise.all(rows.map(async ({ paper, score, draft }) => {
      if (!draft) return { paper, score, answered: score === null ? 0 : 50 };
      const { questions } = await getExamPaper(paper, legacy, prior);
      return { paper, score, answered: questions.filter(q => questionAnswered(q, draft)).length };
    }));
  } catch (error) { if (missingTable(error)) return []; throw error; }
}
export async function examSummary(student: string, includeProgress = false, legacy = false, edition?: 4 | 5): Promise<ExamSummary[]> {
  if (legacy) return summaries(student, includeProgress, 11, 30, true);
  const [base, sixth, old, current, source, extended] = await Promise.all([
    summaries(student, includeProgress, 1, 5, false),
    summaries(student, includeProgress, 6, 6, false),
    edition === 5 ? [] : summaries(student, includeProgress, 7, 40, false, true),
    edition === 4 ? [] : summaries(student, includeProgress, 7, 40, false),
    edition === 4 ? [] : summaries(student, includeProgress, 41, 44, false),
    edition === 4 ? [] : summaries(student, includeProgress, 45, 52, false),
  ]);
  return [...new Map([...base,...sixth,...old,...current,...source,...extended].map(row=>[row.paper,row])).values()];
}
export function mayDownloadExam(id: string, rows: SummaryRow[], prior = false) {
  if (id === "math-final-pack" || id === "math-final-answers") return finalExamOrder.every(n => (prior && isSourceExam(n)) || rows.some(row => row.paper === n && row.score !== null));
  return rows.some(row => row.score !== null && id === `math-final-answers-${row.paper}`);
}
function stateFromRow(row: RecordRow | undefined, paper: ExamPaper): ExamState {
  if (!row) return { values: {}, revision: 0 };
  const state: ExamState = { values: row.answers, revision: row.revision };
  if (row.grade && row.submitted_at) {
    state.score = row.grade.score;
    state.submittedAt = row.submitted_at.toISOString();
    state.marks = paper.keys.map((key, n) => ({
      correct: row.grade!.correct[n], answer: key.answer, explanation: key.explanation,
      figure: key.figure, fieldAnswers: key.values,
    }));
  }
  return state;
}
function select(number: number, legacy: boolean, prior = false) {
  return `SELECT paper, answers, revision, grade, submitted_at FROM ${examTable(number, legacy, prior)} WHERE student_id=$1 AND paper=$2`;
}
export async function examState(student: string, number: number, paper: ExamPaper, legacy = false, prior = false) {
  try {
    const record = await pool.query<RecordRow>(select(number, legacy, prior), [student, number]);
    return stateFromRow(record.rows[0], paper);
  } catch (error) { if (missingTable(error)) return stateFromRow(undefined, paper); throw error; }
}
let ready: Promise<void> | undefined;
async function prepareTable() {
  // Only a write initializes storage. Read-only preflight and merely opening a paper never create a learner record.
  ready ??= (async () => {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(hashtextextended('math-final-papers-schema',0))");
      await client.query(`CREATE TABLE IF NOT EXISTS math_final_papers (
        student_id text NOT NULL, paper smallint NOT NULL CHECK(paper BETWEEN 1 AND 30),
        answers jsonb NOT NULL, revision integer NOT NULL, grade jsonb, submitted_at timestamptz,
        PRIMARY KEY(student_id,paper), CHECK((grade IS NULL) = (submitted_at IS NULL)))`);
      // Widen the existing ten-paper constraint once under the schema lock.
      // No draft, submission or historical grade is rewritten.
      await client.query(`DO $migration$
        BEGIN
          IF EXISTS (SELECT 1 FROM pg_constraint
            WHERE conrelid = 'math_final_papers'::regclass
              AND conname = 'math_final_papers_paper_check'
              AND pg_get_constraintdef(oid) LIKE '%paper <= 10%') THEN
            ALTER TABLE math_final_papers
              DROP CONSTRAINT math_final_papers_paper_check,
              ADD CONSTRAINT math_final_papers_paper_check CHECK (paper BETWEEN 1 AND 30);
          END IF;
        END $migration$`);
      await client.query(`CREATE TABLE IF NOT EXISTS math_final_papers_v2 (
        LIKE math_final_papers INCLUDING ALL, CHECK (paper BETWEEN 11 AND 30))`);
      // Reuse the column types and primary key, but keep the earlier paper
      // ranges untouched. This table is created only on a learner write.
      await client.query(`CREATE TABLE IF NOT EXISTS math_final_papers_v3 (
        LIKE math_final_papers INCLUDING INDEXES, CHECK (paper BETWEEN 31 AND 40),
        CHECK ((grade IS NULL) = (submitted_at IS NULL)))`);
      await client.query(`CREATE TABLE IF NOT EXISTS math_final_papers_v4 (
        LIKE math_final_papers INCLUDING INDEXES, CHECK (paper BETWEEN 6 AND 40),
        CHECK ((grade IS NULL) = (submitted_at IS NULL)))`);
      await client.query(`CREATE TABLE IF NOT EXISTS math_final_papers_v5 (
        LIKE math_final_papers INCLUDING INDEXES, CHECK (paper BETWEEN 7 AND 40),
        CHECK ((grade IS NULL) = (submitted_at IS NULL)))`);
      await client.query(`CREATE TABLE IF NOT EXISTS math_final_papers_v6 (
        LIKE math_final_papers INCLUDING INDEXES, CHECK (paper BETWEEN 41 AND 44),
        CHECK ((grade IS NULL) = (submitted_at IS NULL)))`);
      await client.query(`CREATE TABLE IF NOT EXISTS math_final_papers_v7 (
        LIKE math_final_papers INCLUDING INDEXES, CHECK (paper BETWEEN 45 AND 52),
        CHECK ((grade IS NULL) = (submitted_at IS NULL)))`);
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK"); throw error; }
    finally { client.release(); }
  })().catch(error => { ready = undefined; throw error; });
  return ready;
}
export class ExamRevisionConflict extends Error {
  constructor(public state: ExamState) { super("这份卷子在其他页面有更新。"); }
}
async function recordFinishedPaper(client: PoolClient, student: string, number: number, legacy: boolean, prior: boolean) {
  const updated = hasOriginalExam(number) && !legacy;
  const suffix = isSprintExam(number) ? "（冲刺提高）" : updated ? "（进阶版）" : "";
  const version = examEdition(number, legacy, prior);
  const prefix = version === 1 ? "math-final:" : "math-final:v"+version+":";
  const created = await client.query(`INSERT INTO practice_rounds(student_id, activity, session_key, answered, due_at)
    VALUES($1,$2,$3,50,now()) RETURNING id`, [student, "数学期末模拟 · " + examTitle(number) + suffix, prefix + number]);
  await client.query("UPDATE practice_rounds SET finished_at=now() WHERE id=$1", [created.rows[0].id]);
}
export async function saveExam(student: string, number: number, paper: ExamPaper, values: ExamValues, revision: number, submit: boolean, legacy = false, prior = false) {
  await prepareTable();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [`math-final:${student}:${number}`]);
    const previous = (await client.query<RecordRow>(select(number, legacy, prior), [student, number])).rows[0];
    if (previous?.submitted_at) {
      await client.query("COMMIT");
      return stateFromRow(previous, paper);
    }
    if ((previous?.revision ?? 0) !== revision) throw new ExamRevisionConflict(stateFromRow(previous, paper));
    const grade = submit ? gradeExam(paper, values) : null;
    const saved = await client.query<RecordRow>(`INSERT INTO ${examTable(number, legacy, prior)}(student_id,paper,answers,revision,grade,submitted_at)
      VALUES($1,$2,$3,$4,$5,CASE WHEN $6::boolean THEN now() END)
      ON CONFLICT(student_id,paper) DO UPDATE SET answers=EXCLUDED.answers, revision=EXCLUDED.revision,
      grade=EXCLUDED.grade, submitted_at=EXCLUDED.submitted_at RETURNING *`,
      [student, number, JSON.stringify(values), revision + 1, grade ? JSON.stringify(grade) : null, submit]);
    if (submit) await recordFinishedPaper(client, student, number, legacy, prior);
    await client.query("COMMIT");
    return stateFromRow(saved.rows[0], paper);
  } catch (error) { await client.query("ROLLBACK"); throw error; }
  finally { client.release(); }
}
