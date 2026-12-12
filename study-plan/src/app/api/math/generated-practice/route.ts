import { NextRequest, NextResponse } from "next/server";
import { holidayAccess, holidayBody, holidayHeaders } from "@/server/holiday-math-700/http";
import { bankProfile } from "@/server/grade6-bank/http";
import { firstSubmissions, saveFirstSubmission } from "@/server/first-submission";
import { generateMathQuestions, generatedMathQuestionById, gradeGeneratedMathQuestion, type MathGeneratedDifficulty, type MathGeneratedQuestion } from "@/lib/math-generated-practice";
const SCOPE = "math:generated:v1";
export const dynamic = "force-dynamic";
type Feedback = { answer: string; explanation: string; isCorrect: boolean; wrongReason: string };
function params(unit: string, difficulty: string) {
  if (!/^unit-[1-8]$/.test(unit) || !["medium", "hard", "super"].includes(difficulty)) throw new Error("请选择有效的单元与难度");
  return generateMathQuestions(unit, difficulty as MathGeneratedDifficulty, 100);
}
// Explicit projection keeps answer keys and future grading-only fields on the server.
function publicQuestion({ id, unitId, unitTitle, difficulty, difficultyLabel, index, type, prompt, options, tags }: MathGeneratedQuestion) {
  return { id, unitId, unitTitle, difficulty, difficultyLabel, index, type, prompt, options, tags };
}

export async function GET(request: NextRequest) {
  const denied = holidayAccess(request); if (denied) return denied;
  try {
    const questions = params(request.nextUrl.searchParams.get("unit") ?? "", request.nextUrl.searchParams.get("difficulty") ?? "");
    const ids = questions.map(question => question.id);
    const records = await firstSubmissions<string, Feedback>(bankProfile(request).id, SCOPE, undefined, ids);
    const attempts = Object.fromEntries(ids.flatMap(id => {
      const record = records[id];
      return record ? [[id, { value: record.answer, isCorrect: record.feedback.isCorrect, feedback: record.feedback }]] : [];
    }));
    return NextResponse.json({ questions: questions.map(publicQuestion), attempts }, { headers: holidayHeaders });
  } catch { return NextResponse.json({ error: "学习记录暂不可用" }, { status: 503, headers: holidayHeaders }); }
}
export async function POST(request: NextRequest) {
  const denied = holidayAccess(request, true); if (denied) return denied;
  try {
    const body = await holidayBody(request);
    if (Object.keys(body).some(k => !["question_id", "value"].includes(k))) throw new Error("提交字段不正确");
    const question = generatedMathQuestionById(body.question_id);
    if (!question) return NextResponse.json({ error: "题目不存在" }, { status: 404, headers: holidayHeaders });
    if (typeof body.value !== "string" || !body.value.trim() || body.value.length > 3000) throw new Error("请填写答案");
    const saved = await saveFirstSubmission<string, Feedback>(bankProfile(request).id, SCOPE, question.id, body.value.trim(), value => ({ answer: question.answer, explanation: question.explanation, isCorrect: gradeGeneratedMathQuestion(question, value), wrongReason: question.wrongReasons?.[value] ?? "这个答案没有满足题干条件。" }), undefined, request.headers.get("x-practice-round"));
    return NextResponse.json({ value: saved.answer, isCorrect: saved.feedback.isCorrect, feedback: saved.feedback, locked: true }, { headers: holidayHeaders });
  } catch (error) { const message = error instanceof Error ? error.message : ""; const safe = /^(提交字段|请填写)/.test(message); return NextResponse.json({ error: safe ? message : "提交失败，请稍后重试" }, { status: safe ? 400 : 503, headers: holidayHeaders }); }
}
