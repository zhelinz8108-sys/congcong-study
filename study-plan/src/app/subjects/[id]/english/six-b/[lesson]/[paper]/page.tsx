import { notFound } from "next/navigation";
import { getFamilySession } from "@/server/family-session";
import { springPaper, directory } from "@/server/english-six-b/course";
import EnglishSixPractice from "@/components/english-six-practice";

export const metadata = { title: "六下英语 · 互动练习" };
export default async function Page({ params }: {params: Promise<{id:string;lesson:string;paper:string}>}) {
  const {access, profile} = await getFamilySession();
  if (!access.allowed) return null;
  const {id,lesson,paper} = await params;
  if (!/^([1-9]|10|11)$/.test(lesson)) notFound();
  const n = Number(lesson);
  const data = springPaper(n,paper);
  if (!data) notFound();
  return <EnglishSixPractice subjectId={id} unit={n} spring={{data,profile:profile.id,label:directory[n-1]?.label ?? "模拟卷"}}/>;
}
