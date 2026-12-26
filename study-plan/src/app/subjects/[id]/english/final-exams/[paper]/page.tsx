import { notFound } from "next/navigation";
import { getFamilySession } from "@/server/family-session";
import { getPaper } from "@/server/english-finals/papers";
import { validPaper } from "@/lib/english-finals";
import { AnswerSheet } from "./answer-sheet";

export const metadata = { title: "英语期末模拟考试 · 译林六上" };
export default async function Page({ params }: { params: Promise<{ id: string; paper: string }> }) {
  const { access, profile } = await getFamilySession();
  if (!access.allowed) return null;
  const { id, paper } = await params;
  if (!validPaper(paper)) notFound();
  return <AnswerSheet key={profile.id + ":" + paper} paper={getPaper(Number(paper))} profile={profile.id} subject={id} />;
}
