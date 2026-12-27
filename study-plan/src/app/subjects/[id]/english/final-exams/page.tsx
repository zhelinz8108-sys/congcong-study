import Image from "next/image";
import Link from "next/link";
import { examRevision, sprintSkills, sprintBands } from "@/lib/english-finals";
import { getFamilySession } from "@/server/family-session";
import { summaries } from "@/server/english-finals/papers";
import { WrittenDirectory } from "./written";
import { PaperStatus } from "./progress";
import s from "./exams.module.css";

export const metadata = { title: "译林六上英语 · 40 套期末模拟卷" };

export default async function Exams({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ set?: string }>;
}) {
  const { access, profile } = await getFamilySession();
  if (!access.allowed) return null;
  const { id } = await params;
  const { set } = await searchParams;
  const advanced = set === "advanced";
  const sprint = set === "sprint";
  const written = sprint || advanced || set === "written";
  const base = `/subjects/${id}/english`;
  return <main className={s.page}>
    <nav className={s.back}><Link href={`/subjects/${id}`}>← 英语首页</Link>
      <Link href={base + "/term-review"} prefetch={false}>复习知识点 →</Link></nav>
    <header className={s.hero}>
      <p className={s.kicker}>译林版 · 六年级上册　/　{sprint ? "考前冲刺" : advanced ? "综合提高" : "中等偏难"}</p>
      <h1>英语期末模拟卷</h1>
      <p>40 套原创试卷 · 每卷 60 分钟 · 满分 100 分</p>
      <nav className={s.editions} aria-label="选择试卷类型">
        <Link href={base + "/final-exams"} aria-current={!written ? "page" : undefined}>01–10 · 含听力</Link>
        <Link href={base + "/final-exams?set=written"} aria-current={set === "written" ? "page" : undefined}>11–20 · 无听力</Link>
        <Link href={base + "/final-exams?set=advanced"} aria-current={advanced ? "page" : undefined}>21–30 · 无听力提高</Link>
        <Link href={base + "/final-exams?set=sprint"} aria-current={sprint ? "page" : undefined}>31–40 · 无听力冲刺</Link>
      </nav>
      <div className={s.distribution}>
        {sprint ? sprintSkills.map((skill, i) => <span key={skill}>{skill} {sprintBands[i]}</span>) :
          written ? <><span>语法 60</span><span>情境表达 10</span><span>完形填空 15</span><span>阅读理解 15</span></> :
          <><span>听力 30</span><span>语言与交际 30</span><span>完形与阅读 30</span><span>写作 10</span></>}
      </div>
    </header>
    {written ? <WrittenDirectory base={base} profile={profile.id} advanced={advanced} sprint={sprint} /> : <>
    <p className={s.note}>每卷覆盖八个单元，含听对话选图、短文首字母填空和任务型阅读。交卷后可看 70 道题的解析、听力原文和作文范文。作文按评分表自评。新旧答卷分开保存在本机浏览器。</p>
    <a className={s.download} href={`/api/english/final-exams/media/student.pdf?v=${examRevision}`} download>下载 10 套空白学生卷 <span>A4 · 60 页　↓</span></a>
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
      <p>按本站 2026 秋译林六上八单元编写。修订参考了<a href="https://github.com/Xuu-zz/English-Grammar-quiz-66/blob/main/lianxi.html#L647-L1947" target="_blank" rel="noreferrer">新版单元拔高练习</a>的改句、补句和首字母填空，以及<a href="https://github.com/shinelee2014/listen-pick" target="_blank" rel="noreferrer">苏州小学听力练习</a>的听音选图形式。</p>
      <p>尚未核实江苏新版期末真卷。题量、分值和难度由本站设计。每卷保留基础题，较难的题目要求结合上下文、辨别计划变化或整合多条线索。</p>
      <p>初版还参考过以下跨教材资料。</p>
      <p><a href="https://github.com/Everydaaaaaaaaaaaaaaay/rplearn/blob/a2846cef061f41fbcea81c4b69fc056f5e18b928/Research/GuYouJi-English-Benchmark/CompleteCoverage20261017/SchoolListeningSourceModes-v0.32.json" target="_blank" rel="noreferrer">东城区听力结构记录</a>　<a href="https://github.com/zhuguli1021-eng/primary-english-knowledge-graph/tree/main/corpus/六年级上" target="_blank" rel="noreferrer">人教 PEP 六上模拟卷 15–20</a></p>
      <p>听力由英语合成语音朗读。使用 Piper 英式英语 Alba 和 Alan 声音模型。<a href="https://datashare.ed.ac.uk/handle/10283/3270" target="_blank" rel="noreferrer">Alba 语料</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a></p>
    </details>
    </>}
  </main>;
}
