import Link from "next/link";
import { getFamilySession } from "@/server/family-session";
import { sourceSummaries, summaries } from "@/server/english-finals/papers";
import { readFinalScores } from "@/server/english-finals/scores";
import written from "@/server/english-finals/written.json";
import sprint from "@/server/english-finals/sprint.json";
import { ExamDirectory } from "./directory";
import s from "./exams.module.css";
import d from "./directory.module.css";

export const metadata = { title: "译林六上英语 · 期末模拟卷" };
const papers = [...sourceSummaries, ...summaries, ...written.papers, ...sprint.papers].map(({ number, title, focus }) => ({ number, title, focus }));

export default async function Exams({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ set?: string }>;
}) {
  const { access, profile } = await getFamilySession();
  if (!access.allowed) return null;
  const { id } = await params;
  const { set } = await searchParams;
  const current = ["source", "listening", "written", "advanced", "sprint"].includes(set ?? "") ? set! : "all";
  const directory = `/subjects/${id}/english/final-exams`;
  const scores = await readFinalScores(profile.id).catch(() => null);
  return <main className={d.page}>
    <nav className={d.back} aria-label="返回"><Link href={`/subjects/${id}`}>← 英语首页</Link></nav>
    <ExamDirectory key={profile.id} directory={directory} papers={papers} initialScores={scores} profile={profile.id} set={current} />
    <details className={s.reference}><summary>命题参考与听力说明</summary>
      <p>第 1–15 卷选自六上教辅，覆盖全部八个单元。交卷后可在解析中查看原题出处。</p>
      <p>第 16–55 卷按本站 2026 秋译林六上八单元编写。修订参考了<a href="https://github.com/Xuu-zz/English-Grammar-quiz-66/blob/main/lianxi.html#L647-L1947" target="_blank" rel="noreferrer">新版单元拔高练习</a>的改句、补句和首字母填空，以及<a href="https://github.com/shinelee2014/listen-pick" target="_blank" rel="noreferrer">苏州小学听力练习</a>的听音选图形式。</p>
      <p>尚未核实江苏新版期末真卷。题量、分值和难度由本站设计。每卷保留基础题，较难的题目要求结合上下文、辨别计划变化或整合多条线索。</p>
      <p>初版还参考过以下跨教材资料。</p>
      <p><a href="https://github.com/Everydaaaaaaaaaaaaaaay/rplearn/blob/a2846cef061f41fbcea81c4b69fc056f5e18b928/Research/GuYouJi-English-Benchmark/CompleteCoverage20261017/SchoolListeningSourceModes-v0.32.json" target="_blank" rel="noreferrer">东城区听力结构记录</a>　<a href="https://github.com/zhuguli1021-eng/primary-english-knowledge-graph/tree/main/corpus/六年级上" target="_blank" rel="noreferrer">人教 PEP 六上模拟卷 15–20</a></p>
      <p>听力由英语合成语音朗读。使用 Piper 英式英语 Alba 和 Alan 声音模型。<a href="https://datashare.ed.ac.uk/handle/10283/3270" target="_blank" rel="noreferrer">Alba 语料</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a></p>
    </details>
  </main>;
}
