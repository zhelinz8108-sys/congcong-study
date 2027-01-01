import { NextResponse } from "next/server";
import { displayNumber, finalTotal } from "@/lib/english-finals";
import { getFamilySession } from "@/server/family-session";
import { readFinalScores } from "@/server/english-finals/scores";

export async function GET() {
  const { access, profile } = await getFamilySession();
  const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
  if (!access.allowed) return NextResponse.json({ error: "请先登录。" }, { status: 401, headers });
  const scores = await readFinalScores(profile.id).catch(() => null);
  if (!scores) return NextResponse.json({ error: "成绩暂时无法同步。" }, { status: 503, headers });
  const latest = scores.slice().sort((a, b) => Number(a.attemptId === "legacy") - Number(b.attemptId === "legacy") || b.submittedAt.localeCompare(a.submittedAt))[0];
  const preview = latest ? `第 ${displayNumber(latest.paper)} 卷 · ${finalTotal(latest) === null ? `客观题 ${latest.objective}/90，作文待评` : finalTotal(latest) + " 分"}` : "";
  const note = latest?.verifiedCredit ? "（已补分，待全卷核对）" : latest?.pendingRegrade ? "（待重算）" : "";
  return NextResponse.json({ profile: profile.id, scores, preview: preview + note }, { headers });
}
