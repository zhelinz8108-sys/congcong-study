import Image from "next/image";
import Link from "next/link";
import { getFamilySession } from "@/server/family-session";
import { summaries } from "@/server/english-finals/papers";
import { PaperStatus } from "./progress";
import s from "./exams.module.css";

export const metadata = { title: "译林六上英语 · 10 套期末模拟卷" };

export default async function Exams({ params }: { params: Promise<{ id: string }> }) {
  const { access, profile } = await getFamilySession();
  if (!access.allowed) return null;
  const { id } = await params;
  const base = `/subjects/${id}/english`;
  return <main className={s.page}>
    <nav className={s.back}><Link href={`/subjects/${id}`}>← 英语首页</Link>
      <Link href={base + "/term-review"} prefetch={false}>复习知识点 →</Link></nav>
    <header className={s.hero}>
      <p className={s.kicker}>译林版 · 六年级上册　/　中等偏难</p>
      <h1>英语期末模拟卷</h1>
      <p>10 套原创试卷 · 每卷 60 分钟 · 满分 100 分</p>
      <div className={s.distribution}>
        <span>听力 30</span><span>语言与交际 30</span><span>完形与阅读 30</span><span>写作 10</span>
      </div>
    </header>
    <p className={s.note}>每卷覆盖八个单元。听力材料读两遍，交卷后看逐题解析、原文和范文。作文按评分表自评。答卷保存在本机浏览器。</p>
    <a className={s.download} href="/api/english/final-exams/media/student.pdf" download>下载 10 套空白学生卷 <span>A4 · 60 页　↓</span></a>
    <div className={s.library}>
      {summaries.map(item => <Link prefetch={false} href={base + "/final-exams/" + item.number}
        key={item.number} className={s.entry}>
        <div className={s.cover}>
          {item.number === 1
            ? <Image className={s.stage} src="/english-term/autumn.webp" width={1536} height={1024} alt="" unoptimized />
            : <Image src={`/english-knowledge/${item.number === 9 ? 12 : item.number}.webp`}
              width={118} height={95} alt="" unoptimized />}
        </div>
        <div><p className={s.kicker}>模拟卷 {String(item.number).padStart(2, "0")}</p>
          <h2>{item.title}</h2><p>{item.focus}</p>
          <PaperStatus profile={profile.id} number={item.number} /></div>
        <b aria-hidden="true">→</b>
      </Link>)}
    </div>
    <details className={s.reference}><summary>命题参考与听力说明</summary>
      <p>考点来自本站译林六上八个单元。参考东城区 2024—2025 学年第一学期六年级英语期末卷的公开听力题型记录，以及六份人教 PEP 版六上模拟卷的笔试任务。题目、分值和范文均为本站另行设计。</p>
      <p><a href="https://github.com/Everydaaaaaaaaaaaaaaay/rplearn/blob/a2846cef061f41fbcea81c4b69fc056f5e18b928/Research/GuYouJi-English-Benchmark/CompleteCoverage20261017/SchoolListeningSourceModes-v0.32.json" target="_blank" rel="noreferrer">东城区听力结构记录</a>　<a href="https://github.com/zhuguli1021-eng/primary-english-knowledge-graph/tree/main/corpus/六年级上" target="_blank" rel="noreferrer">六上卷 15–20 的公开题面</a></p>
      <p>听力由英语合成语音朗读。使用 Piper 英式英语 Alba 和 Alan 声音模型。<a href="https://datashare.ed.ac.uk/handle/10283/3270" target="_blank" rel="noreferrer">Alba 语料</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a></p>
    </details>
  </main>;
}
