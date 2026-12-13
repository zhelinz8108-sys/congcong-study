import { getFamilySession } from "@/server/family-session";
import { units, sections } from "@/lib/chinese-term/course";
import { exam } from "@/lib/chinese-term/exam";
import { methods, sentenceTips } from "@/lib/chinese-term/methods";
import { ChineseReview } from "./chinese-review";

export const dynamic = "force-dynamic";
export const metadata = { title: "六上语文期末总复习 · 聪聪学习计划" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const session = await getFamilySession();
  if (!session.access.allowed) return null;
  const { id } = await params;
  return <ChineseReview subject={id} profile={session.profile.id} units={units} sections={sections}
    sentences={sentenceTips} methods={methods} exam={exam} />;
}
