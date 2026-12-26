import { NextRequest, NextResponse } from "next/server";
import { validPaper } from "@/lib/english-finals";
import { getFamilySession } from "@/server/family-session";
import { unsafeSubmissionOrigin } from "@/server/submission-request";
import { readJsonObject } from "@/server/read-json-object";
import { assess, getPaper } from "@/server/english-finals/papers";

const response = (data: unknown, status = 200) => NextResponse.json(data, {
  status, headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
});
export async function POST(request: NextRequest, { params }: { params: Promise<{ paper: string }> }) {
  const { access, profile } = await getFamilySession();
  if (!access.allowed || unsafeSubmissionOrigin(request)) return response({ error: "请重新登录后交卷。" }, 403);
  const { paper } = await params;
  if (!validPaper(paper)) return response({ error: "没有这份试卷。" }, 404);
  const data = await readJsonObject(request, 48000).catch(() => null);
  if (!data) return response({ error: "请检查作答内容。" }, 400);
  if (data.profile !== profile.id) return response({ error: "学习档案已切换，请回到原档案再交卷。" }, 409);
  const responses = data.answers;
  // An open first-edition tab still contains 65 answers in a different order.
  if (Number(paper) <= 10 && Array.isArray(responses) && responses.length === 65) {
    return response({ error: "试卷已修订，请刷新后打开新版。旧答卷仍保留在本机。" }, 409);
  }
  const questions = getPaper(Number(paper)).sections.flatMap(s => s.questions);
  if (!Array.isArray(responses) || responses.length !== questions.length || responses.some((v, i) =>
    typeof v !== "string" || v.length > 180 ||
    (v && questions[i].options.length > 0 && !questions[i].options.includes(v)))) {
    return response({ error: "答卷格式有误，请刷新后再试。" }, 400);
  }
  return response(assess(Number(paper), responses));
}
