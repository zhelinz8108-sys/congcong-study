"use client";

import Link from "next/link";
import { useState } from "react";
import { finalExamNames, type ExamSummary } from "@/lib/math-final-exams";

const topics = [
  "圆内正方形 · 平行四边形补图 · 购买方案",
  "半圆弧长 · 轴对称作图 · 花苗数量",
  "弓形面积 · 折线旋转 · 围栏设计",
  "组合图形周长 · 三角形放大 · 粮食调配",
  "半圆环 · 长方形对角线 · 海报放缩",
  "正方形中的圆弧 · 最短路线 · 货车调度",
  "跑道面积 · 等积三角形 · 比赛排程",
  "半圆缺口 · 长方形缩小 · 整包购买",
  "扇形面积 · 线段平移 · 溶液配比",
  "圆孔面积 · 方格画圆 · 剪纸方案",
];
const filters = ["全部", "待开始", "作答中", "已交卷"] as const;
type Filter = typeof filters[number];

export default function ExamDirectory({ directory, records, canPrintKeys }: {
  directory: string; records: ExamSummary[]; canPrintKeys: boolean;
}) {
  const [filter, setFilter] = useState<Filter>("全部");
  const papers = finalExamNames.map((name, index) => {
    const paper = index + 1, record = records.find(r => r.paper === paper);
    const status = !record ? "待开始" : record.score === null ? "作答中" : "已交卷";
    return { paper, name, record, status, href: directory + "/" + paper };
  });
  const selected = papers.find(p => p.status === "作答中") ?? papers.find(p => p.status === "待开始") ?? papers[0];
  const finished = papers.filter(p => p.status === "已交卷").length;
  const visible = papers.filter(p => filter === "全部" || p.status === filter);
  const primary = selected.status === "作答中" ? "继续" : selected.status === "已交卷" ? "回顾" : "开始";
  return <>
    <header className="exam-cover">
      <div className="exam-cover-art" aria-hidden="true" />
      <div className="exam-cover-content">
        <p className="exam-course"><i aria-hidden="true" />六年级上册 · 数学</p>
        <h1>期末模拟</h1>
        <p className="exam-cover-spec">每卷 50 题<span>·</span>每题 2 分<span>·</span>满分 100 分</p>
        <div className="exam-cover-actions">
          <Link className="exam-cover-go" href={selected.href} prefetch={false}>{primary}模拟{selected.name}<span aria-hidden="true">→</span></Link>
          <span className="cover-completion">已交 <b>{finished}</b> / 10 卷</span>
        </div>
      </div>
    </header>
    <section className="exam-library" aria-labelledby="paper-library">
      <div className="exam-library-head"><h2 id="paper-library">我的试卷</h2>
        <a className="exam-print-link" href="/api/grade-six-reviews/math-final-student?download=1" download><span aria-hidden="true">↓</span> 打印试卷</a>
      </div>
      <div className="exam-filters" role="group" aria-label="按作答状态筛选">
        {filters.map(f => <button type="button" key={f} aria-pressed={f === filter} onClick={() => setFilter(f)}>{f}<span>{f === "全部" ? papers.length : papers.filter(p => p.status === f).length}</span></button>)}
      </div>
      {visible.length ? <ol className="exam-list" aria-label="模拟试卷">{visible.map(({paper, name, record, status, href}) =>
        <li key={paper}><Link className="exam-paper-link" href={href} prefetch={false} data-status={status}>
          <span className={"paper-cover-mark cover-"+paper} aria-hidden="true"><i/><b/></span>
          <span className="paper-info"><strong>模拟{name}</strong><span className="paper-topics">{topics[paper-1]}</span></span>
          <span className="paper-action">
            <span>{record ? record.score === null ? "继续作答" : record.score + " 分 · 查看解析" : "开始答题"}</span>
            {record && record.score === null && <small>已答 {record.answered} / 50</small>}
          </span><span className="paper-arrow" aria-hidden="true">→</span>
        </Link></li>
      )}</ol> : <div className="exam-empty" role="status"><p>{filter === "已交卷" ? "交卷后，可以在这里查看成绩和解析。" : filter === "作答中" ? "还没有作答中的试卷。" : "十份卷子都已开始。"}</p>
        <button type="button" onClick={() => setFilter("全部")}>查看全部试卷 →</button></div>}
      {canPrintKeys && <div className="exam-downloads"><a href="/api/grade-six-reviews/math-final-answers?download=1" download>全套答案解析 PDF</a><a href="/api/grade-six-reviews/math-final-pack?download=1" download>逐卷打印包 ZIP</a></div>}
    </section>
  </>;
}
