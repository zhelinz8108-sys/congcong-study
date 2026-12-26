import "server-only";
import { markReadingShort } from "./reading-rubrics/index";
import { pool } from "@/lib/db";
import { ensureCloudProgressSchema } from "@/lib/cloud-progress-schema";
import { firstSubmissions, saveFirstSubmission } from "./first-submission";
import { CHINESE_READING_PASSAGES, getChineseReadingPassage, getChineseReadingTopic, previousReadingQuestion, gradeChineseReadingQuestion } from "@/lib/chinese-reading";
import type { ReadingFeedback, ReadingMistake, ReadingPublicPassage, ReadingSubmission } from "@/lib/chinese-reading-model";

export const CHINESE_READING_SCOPE = "chinese:reading:attempts:v1";
const legacyScope = "chinese:reading:mistakes:v1";

export function readingPublicPassage(id: string): ReadingPublicPassage | undefined {
  const passage = getChineseReadingPassage(id);
  if (!passage) return undefined;
  return { ...passage, questions: passage.questions.map(({ id, type, prompt, options }) => ({ id, type, prompt, ...(options ? { options } : {}) })) };
}

export function gradeReadingSubmission(passageId: string, questionId: string, value: string): ReadingFeedback {
  const passage = getChineseReadingPassage(passageId);
  const question = passage?.questions.find(q => q.id === questionId);
  if (!passage || !question) throw new Error("没有找到这道题。");
  if (!value.trim() || value.length > 8000) throw new Error("请填写答案（最多 8000 字）。");
  if (question.type === "choice" && !question.options?.includes(value)) throw new Error("请选择有效选项。");
  const shortGrade = question.type === "short" ? markReadingShort(question, passage.body, value) : undefined;
  return { answer: question.answer, scoringPoints: question.scoringPoints, template: question.template,
    explanation: question.explanation, mistakeTags: question.mistakeTags,
    ...(shortGrade ? { shortGrade } : {}),
    isCorrect: shortGrade ? shortGrade.score === shortGrade.maxScore : gradeChineseReadingQuestion(question, value) };
}

// Old reading only saved mistakes, not every answer. Keep those retained answers
// locked; do not invent scores for the historical answers that were never saved.
async function retainedLegacyMistakes(studentId: string): Promise<ReadingMistake[]> {
  // A failed history read is not evidence of no history, even in development.
  await ensureCloudProgressSchema();
  const result = await pool.query("SELECT payload FROM student_cloud_state WHERE student_id=$1 AND scope=$2", [studentId, legacyScope]);
  return Array.isArray(result.rows[0]?.payload) ? result.rows[0].payload : [];
}

function legacySubmission(record: ReadingMistake): ReadingSubmission | undefined {
  const current = getChineseReadingPassage(record.passageId)?.questions.find(q => q.id === record.questionId);
  const question = current && (previousReadingQuestion(current.id) ?? current);
  if (!question || typeof record.response !== "string" || !record.response.trim()) return undefined;
  return { answer: record.response, submittedAt: record.updatedAt || new Date(0).toISOString(),
    feedback: { answer: question.type === "short" && typeof record.answer === "string" ? record.answer : question.answer,
      scoringPoints: question.scoringPoints, template: question.template,
      explanation: question.explanation, mistakeTags: question.mistakeTags,
      // These legacy entries are retained mistakes, not new submissions. Keep
      // their recorded wrong outcome even if today's answer rules differ.
      isCorrect: question.type === "short" ? null : false } };
}

export async function readingStudentResults(studentId: string, passageId?: string) {
  const saved = await firstSubmissions<string, ReadingFeedback>(studentId, CHINESE_READING_SCOPE);
  const legacy = await retainedLegacyMistakes(studentId);
  const records: Record<string, ReadingSubmission> = {};
  for (const record of [...legacy].sort((a, b) => (a.updatedAt ?? "").localeCompare(b.updatedAt ?? ""))) {
    const submission = legacySubmission(record);
    if (submission && !records[record.questionId]) records[record.questionId] = submission;
  }
  Object.assign(records, saved);
  // Display the original question alongside its locked answer, without rewriting storage.
  for (const [key, record] of Object.entries(records)) {
    const previous = previousReadingQuestion(key);
    if (previous && previous.template === record.feedback.template) {
      const { id, type, prompt, options } = previous;
      records[key] = { ...record, previousQuestion: { id, type, prompt, options } };
    }
  }
  // Only project a practice estimate onto previously ungraded answers from the
  // same edition. Never replace a stored grade or a prior edition's feedback.
  for (const passage of CHINESE_READING_PASSAGES) {
    if (passageId && passage.id !== passageId) continue;
    for (const q of passage.questions) {
      const record = records[q.id];
      if (q.type !== "short" || !record || record.feedback.isCorrect !== null ||
          record.feedback.shortGrade || record.feedback.answer !== q.answer) continue;
      const shortGrade = { ...markReadingShort(q, passage.body, record.answer), historical: true };
      records[q.id] = { ...record, feedback: { ...record.feedback, shortGrade } };
    }
  }
  if (passageId) {
    const passage = getChineseReadingPassage(passageId);
    if (!passage) throw new Error("没有找到阅读材料。");
    const ids = new Set(passage.questions.map(q => q.id));
    return { records: Object.fromEntries(Object.entries(records).filter(([id]) => ids.has(id))) };
  }
  const mistakes: ReadingMistake[] = [];
  for (const passage of CHINESE_READING_PASSAGES) for (const question of passage.questions) {
    const record = records[question.id];
    const grade = record?.feedback.shortGrade;
    if (!record || record.feedback.isCorrect === true || (grade && grade.score === grade.maxScore)) continue;
    mistakes.push({ id: question.id, passageId: passage.id, passageTitle: passage.title, topicKey: passage.topicKey,
      topicName: getChineseReadingTopic(passage.topicKey).name, questionId: question.id, questionPrompt: record.previousQuestion?.prompt ?? question.prompt,
      response: record.answer, answer: record.feedback.answer, mistakeTags: record.feedback.mistakeTags,
      shortGrade: grade, scoringPoints: record.feedback.scoringPoints, updatedAt: record.submittedAt });
  }
  return { records, mistakes };
}

export async function submitReadingResponse(studentId: string, passageId: string, questionId: string, value: string, round?: string | null) {
  const feedback = gradeReadingSubmission(passageId, questionId, value);
  const legacy = (await retainedLegacyMistakes(studentId)).filter(r => r.passageId === passageId && r.questionId === questionId)
    .sort((a, b) => (a.updatedAt ?? "").localeCompare(b.updatedAt ?? ""))[0];
  const result = await saveFirstSubmission<string, ReadingFeedback>(studentId, CHINESE_READING_SCOPE, questionId, value.trim(),
    () => feedback, legacy ? legacySubmission(legacy) : undefined, round);
  const current = await readingStudentResults(studentId, passageId);
  return { ...result, ...current.records[questionId], ...current };
}

// Revisions are transient practice. Neither saveFirstSubmission nor the activity
// counter is touched, and a revision cannot reveal an unanswered question.
export async function checkReadingRevision(studentId: string, passageId: string, questionId: string, value: string) {
  if (!passageId || !questionId) throw new Error("没有找到这道题。");
  const { records } = await readingStudentResults(studentId, passageId);
  if (!Object.hasOwn(records, questionId)) throw new Error("请先提交本题的首次答案。");
  const feedback = gradeReadingSubmission(passageId, questionId, value);
  if (!feedback.shortGrade || !records[questionId].feedback.shortGrade) throw new Error("本题暂不支持改写评分。");
  return { shortGrade: feedback.shortGrade };
}
