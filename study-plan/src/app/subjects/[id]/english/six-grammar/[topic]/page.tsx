import { notFound } from "next/navigation";
import { GrammarLesson } from "@/components/english-six-grammar";
import { canReadEnglishSixKnowledge } from "@/server/english-six-knowledge-access";
import { grammarDirectory, grammarTopic } from "@/server/english-six-grammar";

export const metadata = { title: "讲解与练习 · 六年级语法 · 聪聪学习计划" };

export default async function Page({ params, searchParams }: {
  params: Promise<{ id: string; topic: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  if (!await canReadEnglishSixKnowledge()) return null;
  const { id, topic } = await params;
  const lesson = await grammarTopic(topic);
  if (!lesson) notFound();
  const directory = await grammarDirectory();
  const next = directory[directory.findIndex(entry => entry.id === topic) + 1];
  return <GrammarLesson key={topic} subjectId={id} lesson={lesson} next={next} initialView={(await searchParams).view} />;
}
