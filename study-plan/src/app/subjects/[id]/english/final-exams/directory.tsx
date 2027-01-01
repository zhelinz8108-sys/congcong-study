"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { displayNumber, examRevision, finalSet, finalTotal, orderedPaperNumbers, writtenPdf, type ExamSummary, type FinalScore } from "@/lib/english-finals";
import { scoreChanged, useDirectoryRecords } from "./progress";
import d from "./directory.module.css";

const sets = [
  { key:"all", name:"全部卷", range:"01–55" }, { key:"source", name:"原题", range:"01–15" },
  { key:"listening", name:"含听力", range:"16–25" }, { key:"written", name:"笔试", range:"26–35" },
  { key:"advanced", name:"提高", range:"36–45" }, { key:"sprint", name:"冲刺", range:"46–55" },
];
const statuses = ["全部", "待开始", "作答中", "已交卷"] as const;
type Status = typeof statuses[number];

function Downloads({ set }: { set: string }) {
  const numbers = orderedPaperNumbers.filter(n => finalSet(n) !== "listening" && (set === "all" || finalSet(n) === set));
  const [sheet, setSheet] = useState(numbers[0]);
  return <details className={d.downloads}>
    <summary>打印试卷 <span aria-hidden="true">↓</span></summary>
    <div className={d.downloadPanel}>{sets.slice(1).filter(group => set === "all" || group.key === set).map(group => {
      const prefix = group.key === "written" ? "" : group.key + "-";
      return <div key={group.key}><b>{group.range} · {group.name}</b>
        {group.key === "listening"
          ? <a href={`/api/english/final-exams/media/student.pdf?v=${examRevision}`} download>学生卷</a>
          : <><a href={writtenPdf(prefix + "student")} download>学生卷</a><a href={writtenPdf(prefix + "answers")} download>教师解析</a></>}
      </div>;
    })}{numbers.length > 0 && <div><select aria-label="选择单份试卷" value={sheet} onChange={e => setSheet(Number(e.target.value))}>
      {numbers.map(n => <option value={n} key={n}>第 {displayNumber(n)} 卷{finalSet(n) === "source" ? " · 原题" : " · 原 " + n}</option>)}
    </select><a href={writtenPdf(sheet)} download>下载单卷</a></div>}
      {set !== "source" && <p>第 16–55 卷的 PDF 沿用原卷号 1–40。</p>}
    </div>
  </details>;
}

export function ExamDirectory({ directory, papers, initialScores, profile, set }: {
  directory: string; papers: ExamSummary[]; initialScores: FinalScore[] | null; profile: string; set: string;
}) {
  const local = useDirectoryRecords(profile);
  const [remote, setRemote] = useState(initialScores ?? []);
  const [scoresAvailable, setScoresAvailable] = useState(initialScores !== null);
  const [filter, setFilter] = useState<Status>("全部");
  useEffect(() => {
    const controller = new AbortController();
    let request = 0;
    const refresh = async () => {
      const sequence = ++request;
      try {
        const res = await fetch("/api/english/final-exams/scores", { cache:"no-store", signal: controller.signal });
        if (!res.ok) throw new Error("成绩暂时无法同步");
        const data = await res.json();
        if (data.profile === profile && !controller.signal.aborted && sequence === request) {
          setRemote(data.scores);
          setScoresAvailable(true);
        }
      } catch {
        if (!controller.signal.aborted && sequence === request) setScoresAvailable(false);
      }
    };
    void refresh();
    window.addEventListener(scoreChanged, refresh);
    window.addEventListener("pageshow", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    return () => {
      controller.abort();
      window.removeEventListener(scoreChanged, refresh);
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [profile, initialScores]);
  const rows = papers.map(p => {
    const rec = local[p.number], shared = remote.find(score => score.paper === p.number);
    const useLocal = rec?.objective !== undefined && (!shared || (rec.attemptId !== "legacy"
      ? rec.attemptId === shared.attemptId || shared.attemptId === "legacy" || !rec.synced
      : shared.attemptId === "legacy" && !rec.synced));
    const objective = useLocal ? rec.objective : shared?.objective;
    const total = useLocal ? rec.total : shared ? finalTotal(shared) : null;
    const draft = !!rec?.started && rec.objective === undefined;
    const status: Status = draft ? "作答中" : objective !== undefined ? "已交卷" : "待开始";
    const grade = objective === undefined ? "" : total === null ? `客观 ${objective}/90` : `${total} 分`;
    return { ...p, status, grade, pending: objective !== undefined && total === null,
      pendingRegrade: !useLocal && shared?.pendingRegrade, adjusted: !useLocal && !!shared?.verifiedCredit, answered: rec?.answered ?? 0,
      oldScore: rec?.oldScore, href: directory + "/" + p.number };
  });
  const group = rows.filter(p => set === "all" || finalSet(p.number) === set);
  const visible = group.filter(p => filter === "全部" || p.status === filter);
  const count = (status: Status) => status === "全部" ? group.length : group.filter(p => p.status === status).length;
  const resume = group.find(p => p.status === "作答中") ?? group.find(p => p.status === "待开始");
  return <>
    <header className={d.cover}>
      <p>译林版 · 六年级上册</p><h1>英语期末模拟</h1>
      <div className={d.spec}>{papers.length} 套试卷 <span>·</span> 每卷 60 分钟 <span>·</span> 满分 100 分</div>
      <div className={d.coverActions}>{resume && <Link href={resume.href} prefetch={false}>{resume.status === "作答中" ? "继续" : "开始"}第 {displayNumber(resume.number)} 卷 <span aria-hidden="true">→</span></Link>}
        {scoresAvailable && <span>已交 {rows.filter(row => row.grade).length} / {rows.length} 卷</span>}</div>
    </header>
    <section className={d.library} aria-labelledby="english-paper-library">
      <div className={d.heading}><h2 id="english-paper-library">我的试卷</h2><Downloads key={set} set={set} /></div>
      {!scoresAvailable && <p className={d.connection} role="status">成绩暂时无法同步，当前显示上次保存的记录。</p>}
      <nav aria-label="选择卷组" className={d.sets}>{sets.map(group => <Link key={group.key} prefetch={false}
        href={directory + (group.key === "all" ? "" : "?set=" + group.key)} aria-current={set === group.key ? "page" : undefined}>
        {group.name}{group.range && <small>{group.range}</small>}
      </Link>)}</nav>
      <div className={d.filters} role="group" aria-label="按作答状态筛选">{statuses.map(status =>
        <button type="button" key={status} onClick={() => setFilter(status)} aria-pressed={status === filter}>{status}<span>{count(status)}</span></button>)}</div>
      {visible.length > 0 ? <ol className={d.list} aria-label="模拟试卷">{visible.map(row =>
        <li key={row.number}><Link href={row.href} prefetch={false} className={d.paper} data-status={row.status}>
          <span className={d.number}>{String(displayNumber(row.number)).padStart(2,"0")}</span>
          <span className={d.title}><strong>{row.title}</strong><small>{row.focus}</small>
            {row.oldScore && <small>旧版成绩 · {row.oldScore}</small>}</span>
          <span className={d.outcome}>
            <b>{row.status === "作答中" ? "继续作答" : row.grade || "开始答题"}</b>
            {row.status === "作答中" ? <small>已答 {row.answered}/{row.number <= 10 ? 71 : 40}{row.grade && " · 上次 " + row.grade}</small>
              : row.grade && <small>{row.adjusted ? "已补分 · 待核对" : row.pendingRegrade ? "原分 · 待重算" : row.pending ? "作文待评" : "已交卷"}</small>}
          </span><span className={d.arrow} aria-hidden="true">›</span>
        </Link></li>)}</ol> : <div className={d.empty}><p>{filter === "已交卷" ? "这一组还没有已提交的试卷。" : filter === "作答中" ? "这一组没有作答中的试卷。" : "这一组试卷都已开始。"}</p>
          <button type="button" onClick={() => setFilter("全部")}>查看全部试卷</button></div>}
    </section>
  </>;
}
