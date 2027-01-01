import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { criteria, examRevision, validPaper } from "@/lib/english-finals";
import { getFamilySession } from "@/server/family-session";
import { unsafeSubmissionOrigin } from "@/server/submission-request";
import { readJsonObject } from "@/server/read-json-object";
import { assess, getPaper } from "@/server/english-finals/papers";
import { saveFinalScore } from "@/server/english-finals/scores";

const response = (data: unknown, status = 200) => NextResponse.json(data, {
  status, headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
});
async function grade(request: NextRequest, { params }: { params: Promise<{ paper: string }> }) {
  const { access, profile } = await getFamilySession();
  if (!access.allowed || unsafeSubmissionOrigin(request)) return response({ error: "请重新登录后交卷。" }, 403);
  const { paper } = await params;
  if (!validPaper(paper)) return response({ error: "没有这份试卷。" }, 404);
  const data = await readJsonObject(request, 48000).catch(() => null);
  if (!data) return response({ error: "请检查作答内容。" }, 400);
  if (data.profile !== profile.id) return response({ error: "学习档案已切换，请回到原档案再交卷。" }, 409);
  const responses = data.answers;
  // Older tabs may have the same number of answers but different questions.
  if (data.revision !== examRevision) {
    return response({ error: "试卷已修订，请刷新后打开新版。旧答卷仍保留在本机。" }, 409);
  }
  const questions = getPaper(Number(paper)).sections.flatMap(s => s.questions);
  if (!Array.isArray(responses) || responses.length !== questions.length || responses.some((v, i) =>
    typeof v !== "string" || v.length > 180 ||
    (v && questions[i].options.length > 0 && !questions[i].options.includes(v)))) {
    return response({ error: "答卷格式有误，请刷新后再试。" }, 400);
  }
  const result = assess(Number(paper), responses);
  const { attemptId, rubric } = data;
  const submitting = request.method === "POST";
  // Clients from the previous release only requested a grade.
  if (submitting && attemptId === undefined) return response({ ...result, attemptId: randomUUID() });
  const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
  if (typeof attemptId !== "string" || !(uuid.test(attemptId) || (!submitting && attemptId === "legacy"))) {
    return response({ error: "答卷编号无效。" }, 400);
  }
  let writing: number | null = 0;
  if (Number(paper) <= 10) {
    if (!Array.isArray(rubric) || rubric.length !== criteria.length || rubric.some((v, i) =>
      v !== "" && (typeof v !== "string" || !/^[0-4]$/.test(v) || Number(v) > criteria[i][1]))) {
      return response({ error: "作文评分格式有误。" }, 400);
    }
    writing = rubric.includes("") ? null : rubric.reduce((sum: number, v: string) => sum + Number(v), 0);
  }
  if (submitting) {
    // Return the checked paper even if the score service is temporarily offline.
    // The browser keeps the same submission ID and retries the score separately.
    const saved = await saveFinalScore(profile.id, Number(paper), attemptId, result.score, writing).catch(() => null);
    return response({ ...result, attemptId, scoreSaved: saved !== null });
  }
  // Recheck a completed local copy against the same edition on the server.
  // An old all-or-nothing total is only a consistency check, never a score input.
  let previous: number | undefined;
  if (data.regrade === true) {
    if (!result.perBlank) return response({ error: "此卷不需要重算。" }, 400);
    previous = questions.reduce((sum, q, i) => sum + (result.marks[i].correct ? q.points : 0), 0);
    if (previous !== data.previousScore) return response({ error: "原成绩与答卷不符，已保留原记录。" }, 409);
  }
  const score = await saveFinalScore(profile.id, Number(paper), attemptId, result.score, writing, previous);
  if (!score) return response({ error: "原成绩与答卷不符，已保留原记录。" }, 409);
  return response({ score, ...(previous !== undefined && { report: result }) });
}

export { grade as POST, grade as PUT };
