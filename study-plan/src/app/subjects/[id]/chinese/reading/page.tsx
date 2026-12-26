import Link from "next/link";
import { getFamilySession } from "@/server/family-session";
import {
  CHINESE_READING_PASSAGES,
  CHINESE_READING_TOPICS,
  featuredReadings,
  getChineseReadingPassagesByTopic,
  type ChineseReadingPassage,
} from "@/lib/chinese-reading";
import s from "../methods/methods.module.css";

export const metadata = { title: "整篇阅读训练 · 聪聪学习计划" };

function ReadingList({ passages, base }: { passages: ChineseReadingPassage[]; base: string }) {
  return (
    <ul className={s.list}>
      {passages.map(p => (
        <li key={p.id}>
          <Link prefetch={false} href={base + "/reading/session/" + p.id}>
            <span>
              <strong>{p.title}</strong>
              <small>{p.genre} · {p.difficulty} · {p.questions.length} 题 · 约 {p.estimatedMinutes} 分钟</small>
              {featuredReadings.includes(p) && <small>{p.focus}</small>}
            </span>
            <span aria-hidden="true">→</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function ChineseReadingPage({ params }: { params: Promise<{ id: string }> }) {
  if (!(await getFamilySession()).access.allowed) return null;
  const home = "/subjects/" + encodeURIComponent((await params).id);
  const base = home + "/chinese";
  const total = CHINESE_READING_PASSAGES.reduce((sum, passage) => sum + passage.questions.length, 0);
  return (
    <main className={s.reader}>
      <nav className={s.top}>
        <Link href={home}>← 语文首页</Link>
        <Link href={base + "/mistakes"}>错题与复核 →</Link>
      </nav>
      <header className={s.hero}>
        <div className={s.label}>五六年级 · {CHINESE_READING_PASSAGES.length} 篇 · {total} 题</div>
        <h1>整篇阅读训练</h1>
        <p>简答题每题 3 分。提交后逐点看得分和补写提示，再对照满分示范改写。首次答案和成绩会保留。</p>
        <Link href={base + "/methods"}>先看答题示范 →</Link>
      </header>
      <nav className={s.chips} aria-label="按阅读专题跳转">
        {CHINESE_READING_TOPICS.map(t => <a key={t.key} href={"#" + t.key}>{t.name}</a>)}
      </nav>
      <h2>新篇选读</h2>
      <p className={s.count}>从故事、科普和展览通知里任选一篇，也可以按上面的专题选题。</p>
      <ReadingList base={base} passages={featuredReadings} />
      {CHINESE_READING_TOPICS.map(topic => (
        <section className={s.topic} key={topic.key} id={topic.key}>
          <h2>{topic.name}</h2>
          <p>{topic.method}</p>
          <Link href={base + "/methods?topic=" + topic.key}>看例题和易错答案 →</Link>
          <ReadingList base={base} passages={getChineseReadingPassagesByTopic(topic.key)} />
        </section>
      ))}
      <div className={s.links}><Link href={base}>五年语文课 →</Link></div>
    </main>
  );
}
