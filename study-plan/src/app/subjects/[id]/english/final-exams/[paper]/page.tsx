import { notFound } from "next/navigation";
import { getFamilySession } from "@/server/family-session";
import { readFinalScores } from "@/server/english-finals/scores";
import { getPaper } from "@/server/english-finals/papers";
import { validPaper } from "@/lib/english-finals";
import { WrittenReview } from "../written";
import { AnswerSheet } from "./answer-sheet";

export const metadata = { title: "英语期末模拟考试 · 译林六上" };
export default async function Page({ params, searchParams }: {
  params: Promise<{ id: string; paper: string }>; searchParams: Promise<{ review?: string }>;
}) {
  const { access, profile } = await getFamilySession();
  if (!access.allowed) return null;
  const { id, paper } = await params;
  if (!validPaper(paper)) notFound();
  if (Number(paper) > 10 && (await searchParams).review === "1") {
    return <WrittenReview base={`/subjects/${id}/english`} number={Number(paper)} />;
  }
  const [sharedScore] = await readFinalScores(profile.id, Number(paper)).catch(() => []);
  return <AnswerSheet sharedScore={sharedScore} key={profile.id + ":" + paper} paper={getPaper(Number(paper))} profile={profile.id} subject={id} />;
}
