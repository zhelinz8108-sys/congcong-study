import { notFound } from "next/navigation";
import { getFamilySession } from "@/server/family-session";
import { directory, knowledge } from "@/server/english-six-b/course";
import EnglishSixKnowledgeReader from "@/components/english-six-knowledge-reader";
import { lessonImage, prompts } from "../presentation";

export const metadata = { title: "六下英语 · 知识精讲与听读" };

export default async function Page({ params }: { params: Promise<{id: string; lesson: string}> }) {
  if (!(await getFamilySession()).access.allowed) return null;
  const { id, lesson } = await params;
  if (!/^([1-9]|10)$/.test(lesson)) notFound();
  const n = Number(lesson);
  const { label, subtitle } = directory[n - 1];
  return <EnglishSixKnowledgeReader subjectId={id} unit={knowledge(n)} related={[]}
    units={directory.map(({ number, title, label }) => ({ number, title, label }))}
    spring={{ label, subtitle, image: lessonImage(n), prompt: prompts[n - 1] }} />;
}
