import { notFound } from "next/navigation";
import { getFamilySession } from "@/server/family-session";
import { getPaper } from "@/server/english-finals/papers";
import { validPaper } from "@/lib/english-finals";
import { WrittenPaper } from "../written";
import { AnswerSheet } from "./answer-sheet";

export const metadata = { title: "英语期末模拟考试 · 译林六上" };
export default async function Page({ params, searchParams }: {
  params: Promise<{ id: string; paper: string }>; searchParams: Promise<{ review?: string }>;
}) {
  const { access, profile } = await getFamilySession();
  if (!access.allowed) return null;
  const { id, paper } = await params;
  if (/^(?:1[1-9]|20)$/.test(paper)) {
    return <WrittenPaper base={`/subjects/${id}/english`} number={Number(paper)} review={(await searchParams).review === "1"} />;
  }
  if (!validPaper(paper)) notFound();
  return <AnswerSheet key={profile.id + ":" + paper} paper={getPaper(Number(paper))} profile={profile.id} subject={id} />;
}
