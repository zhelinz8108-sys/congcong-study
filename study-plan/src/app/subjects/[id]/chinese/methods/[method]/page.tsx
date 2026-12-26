import Link from "next/link";
import { notFound } from "next/navigation";
import { getFamilySession } from "@/server/family-session";
import { directory, lessons } from "@/lib/chinese-methods/catalogue";
import { groups } from "@/lib/chinese-methods/model";
import { getChineseReadingTopic } from "@/lib/chinese-reading";
import { Example, Practice } from "../workshop";
import s from "../methods.module.css";

export default async function Page({ params }: { params: Promise<{ id: string; method: string }> }) {
  const { access, profile } = await getFamilySession();
  if (!access.allowed) return null;
  const { id, method } = await params;
  const entry = directory.find(item => item.id === method);
  if (!entry) notFound();
  const { group } = entry;
  const list = lessons[group];
  const index = list.findIndex(item => item.id === method);
  const lesson = list[index];
  const next = list[index + 1];
  const base = "/subjects/" + encodeURIComponent(id) + "/chinese";
  const path = base + "/methods";
  const back = path + "?group=" + group + "#" + method;
  const writing = group === "writing";
  const topic = lesson.topic && getChineseReadingTopic(lesson.topic);
  return (
    <main className={s.reader}>
      <nav className={s.top}>
        <Link href={back}>← 技巧目录</Link>
        <a href="#practice">直接练一题 ↓</a>
      </nav>
      <header className={s.lesson}>
        <div className={s.label}>{groups[group]} · 第 {index + 1} / {list.length} 讲</div>
        <h1>{lesson.title}</h1>
        <p>{lesson.cue}</p>
        <ol>{lesson.steps.map(step => <li key={step}>{step}</li>)}</ol>
      </header>
      <Example key={method} writing={writing} lesson={lesson} />
      <Practice key={profile.id + method} practice={lesson.practice} writing={writing} />
      <div className={s.links}>
        {topic ? <Link href={base + "/reading#" + topic.key}>整篇练习 · {topic.name} →</Link>
          : writing ? <Link href={base + "?tab=writing"}>去写作档案练整篇 →</Link>
          : <Link href={base + "/term-review"}>六上期末复习 →</Link>}
        {next ? <Link href={path + "/" + next.id}>下一讲 · {next.title} →</Link> : <Link href={back}>回目录选一讲 →</Link>}
      </div>
    </main>
  );
}
