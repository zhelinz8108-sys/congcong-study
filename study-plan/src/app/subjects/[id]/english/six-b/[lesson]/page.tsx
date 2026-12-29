import Link from "next/link";
import { notFound } from "next/navigation";
import { getFamilySession } from "@/server/family-session";
import { directory, knowledge } from "@/server/english-six-b/course";
import { KnowledgeSections, ReadingFrame } from "@/components/english-six-knowledge";
import { KnowledgeAudioProvider } from "@/components/english-six-knowledge-audio";
import s from "@/components/english-six-knowledge.module.css";

export const metadata = { title:"六下英语 · 知识精讲与听读" };
export default async function Page({ params }: {params: Promise<{id:string;lesson:string}>}) {
  if (!(await getFamilySession()).access.allowed) return null;
  const {id,lesson} = await params;
  if (!/^([1-9]|10)$/.test(lesson)) notFound();
  const n=Number(lesson), unit=knowledge(n), row=directory[n-1];
  const base=`/subjects/${id}/english/six-b`;
  return <ReadingFrame subjectId={id} readerUnit={n}>
    <KnowledgeAudioProvider key={n} unit={unit}>
      <Link className={s.back} href={base+"?lesson="+n}>← 六下英语 · {row.label} 练习目录</Link>
      <h1 className="text-3xl font-bold mt-3 mb-5">{row.label} · {unit.title}</h1>
      <nav className={s.unitSwitch} aria-label="选择单元">{directory.map(other=>
        <Link className={s.unitTab} key={other.number} aria-current={other.number===n?"page":undefined} href={base+"/"+other.number} prefetch={false}>{other.label}</Link>)}</nav>
      <KnowledgeSections unit={unit} label={row.label} base={base} />
      <Link className={s.extension} href={base+"/"+n+"/practice"}>学完了，做基础练习 →</Link>
      <Link className={s.back} href={base+"?lesson="+n}>返回练习目录</Link>
    </KnowledgeAudioProvider>
  </ReadingFrame>;
}
