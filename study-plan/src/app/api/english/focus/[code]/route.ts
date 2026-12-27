import { NextResponse, type NextRequest } from "next/server";
import { focusTitle, type Entry } from "@/lib/english-focus";
import { moduleFor, feedback } from "@/server/english-focus/bank";
import { submitFocus } from "@/server/english-focus/storage";
import { StaleAttempt, InvalidAttempt } from "@/server/english-focus/grade";
import { getFamilySession } from "@/server/family-session";
import { unsafeSubmissionOrigin } from "@/server/submission-request";
import { readJsonObject } from "@/server/read-json-object";

const json = (payload: unknown, status = 200) =>
  NextResponse.json(payload, { status, headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } });
export async function POST(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { access, profile } = await getFamilySession();
  if (!access.allowed || unsafeSubmissionOrigin(request)) return json({ error: "请重新登录。" }, 403);
  const { code } = await params;
  if (!focusTitle(code)) return json({ error: "找不到这个专项。" }, 404);
  const body = await readJsonObject(request, 120000).catch(() => null);
  if (!body || !Array.isArray(body.entries)) return json({ error: "请检查作答内容。" }, 400);
  if (profile.id !== body.profile) return json({ error: "档案已切换，请刷新后再练习。" }, 409);
  const source = moduleFor(code);
  try {
    const book = await submitFocus(profile.id, code, source, body.entries as Entry[], body.test === true);
    return json({ book, keys: feedback(source, book) });
  } catch (e) {
    if (e instanceof StaleAttempt) return json({ error: "这道题有新记录，请刷新页面查看。" }, 409);
    if (e instanceof InvalidAttempt) return json({ error: "请检查题号与答案。" }, 400);
    return json({ error: "暂时无法保存，作答仍在本页，请稍后重试。" }, 503);
  }
}
