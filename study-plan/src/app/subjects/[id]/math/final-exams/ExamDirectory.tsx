"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { finalExamNames, finalExamOrder, displayExamNumber, examTitle, hasOriginalExam, isSourceExam, type ExamSummary } from "@/lib/math-final-exams";
import { hasOriginalDraft } from "./[paper]/useExamDraft";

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
  "方中圆 · 平移补点 · 租船方案",
  "圆环面积 · 轴对称 · 交错发车",
  "曲边周长 · 补成矩形 · 比赛排程",
  "扇形拼板 · 画圆 · 还原账本",
  "正方形对角线 · 绕点旋转 · 锯木方案",
  "拼接门牌 · 按比放大 · 投票反推",
  "弓形 · 补平行四边形 · 推算空杯",
  "四角扇形 · 确定中点 · 窗框材料",
  "缺口周长 · 按比缩小 · 两次平均",
  "圆内挖孔 · 格点寻路 · 二进制编码",
  "梯形变形 · 正方形补全 · 颜料调色",
  "缺角面积 · 等积三角形 · 重叠铺路",
  "圆环反推 · 直径找圆心 · 耗材取整",
  "扇形周长 · 中心对称 · 行程图",
  "割补法 · 折线移动 · 比较赛道",
  "半圆弧 · 对称三角形 · 方格计数",
  "边角余料 · 面积反推 · 分批运送",
  "半圆拼合 · 复合变换 · 积木队列",
  "等积转化 · 直角折线 · 约定运算",
  "围边比较 · 正方形对角线 · 取球策略",
  ["三弧拱窗 · 连续平移", "雷达测向 · 徽章配袋限料"],
  ["反推圆环 · 旋转再平移", "围棋合围 · 两次折返"],
  ["扇形拼图 · 逆推放大比", "滨河路线 · 分印合印"],
  ["双弧花瓣 · 比例尺定位", "水库调度 · 换液配比"],
  ["弯道起跑线 · 对称再缩小", "航向转角 · 卡片组数"],
  ["四圆镂花 · 定圆设计", "图纸换算 · 还原赛果"],
  ["古今圆周率 · 格点寻路", "海上会合 · 满减凑单"],
  ["等周围地 · 放大后补图", "反向观测 · 动态检票"],
  ["圆弧徽章 · 斜轴对称", "棋盘星位 · 保证摸棋"],
  ["扇环剪裁 · 定向越野", "雷达追踪 · 贴纸逆推"],
];
const sourceTopics = [
  "跑道起跑线 · 机器人相遇 · 分段计费",
  "阶梯水价 · 圆环扩建 · 进排水问题",
  "黄金分割 · 操场面积 · 地图上的相遇",
  "黄金长方形 · 重合脚印 · 药水配比",
  "操场周长 · 阶梯电价 · 师徒合作",
  "龙舟计时 · 自驾路线 · 盐水混合",
  "圆形花坛 · 海上定位 · 仓库调配",
  "滑雪射击 · 拱桥长度 · 蓄水池",
  "分段电费 · 纸片滚动 · 校园运动",
  "内外跑道 · 列车过桥 · 停车计费",
  "短跑速度 · 阴影周长 · 猴群数量",
  "球赛票价 · 田地分工 · 半圆广场",
];
const filters = ["全部", "待开始", "作答中", "已交卷"] as const;
type Filter = typeof filters[number];

export default function ExamDirectory({ directory, student, records, originalRecords = [], canPrintKeys }: {
  directory: string; student: string; records: ExamSummary[]; originalRecords: ExamSummary[]; canPrintKeys: boolean;
}) {
  const [filter, setFilter] = useState<Filter>("全部");
  const [localDrafts, setLocalDrafts] = useState<number[]>([]);
  useEffect(() => {
    let mounted = true;
    function readDrafts() {
      if (mounted) setLocalDrafts(finalExamNames.map((_, i) => i + 1).filter(n => hasOriginalDraft(student, n)));
    }
    queueMicrotask(readDrafts);
    window.addEventListener("storage", readDrafts);
    window.addEventListener("pageshow", readDrafts);
    return () => {
      mounted = false;
      window.removeEventListener("storage", readDrafts);
      window.removeEventListener("pageshow", readDrafts);
    };
  }, [student]);
  const papers = finalExamOrder.map(paper => {
    const record = records.find(r => r.paper === paper);
    const status = !record ? "待开始" : record.score === null ? "作答中" : "已交卷";
    const title = examTitle(paper);
    return { paper, title, record, status, href: directory + "/" + displayExamNumber(paper) };
  });
  const originals = papers.flatMap(p => {
    if (!hasOriginalExam(p.paper)) return [];
    const record = originalRecords.find(r => r.paper === p.paper);
    if (!record && !localDrafts.includes(p.paper)) return [];
    return [{ ...p, record, status: record?.score == null ? "作答中" : "已交卷", href: directory + "/" + p.paper + "?edition=original" }];
  });
  function row({ paper, title, record, status, href }: typeof papers[number], original = false) {
    const topic = isSourceExam(paper) ? sourceTopics[paper - 41] : topics[paper - 1];
    const order = displayExamNumber(paper);
    return <li key={paper} id={(original ? "original-" : "paper-")+order}>
      <Link className="exam-paper-link" href={href} prefetch={false} data-status={status}>
        <span className={"paper-cover-mark cover-"+((order-1)%10+1)} aria-hidden="true"><i/><b/></span>
        <span className="paper-info">
          <strong>{title}{original && "（原版）"}</strong>
          <span className="paper-topics">{Array.isArray(topic) ? <>{topic[0]}<span>{topic[1]}</span></> : topic}</span>
        </span>
        <span className="paper-action">
          <span>{record ? record.score === null ? "继续作答" : <>{record.score} 分<span className="paper-review">查看解析</span></> : original ? "继续本机草稿" : "开始答题"}</span>
          {record && record.score === null && <small>已答 {record.answered} / 50</small>}
        </span><span className="paper-arrow" aria-hidden="true">→</span>
      </Link>
    </li>;
  }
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
        <p className="exam-cover-spec">每卷 50 题<span>·</span>满分 100 分<span>·</span>第 7 套起每卷 25 道选择题</p>
        <div className="exam-cover-actions">
          <Link className="exam-cover-go" href={selected.href} prefetch={false}>{primary}{selected.title}<span aria-hidden="true">→</span></Link>
          <span className="cover-completion">已交 <b>{finished}</b> / {papers.length} 卷</span>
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
      {filter === "全部" && <nav className="exam-jumps" aria-label="按卷号定位">
        <a href="#paper-1">第 1–6 卷</a>
        <a href="#paper-7"><strong>第 7–18 卷 · 教辅原题</strong></a>
        <a href="#paper-19">第 19–32 卷</a>
        <a href="#paper-33">第 33–42 卷</a>
        <a href="#paper-43">第 43–52 卷 · 冲刺提高</a>
        {originals.length > 0 && <a href="#original-library">原版作答记录</a>}
      </nav>}
      {visible.length ? <ol className="exam-list" aria-label="模拟试卷">{visible.map(p => row(p))}</ol> : <div className="exam-empty" role="status"><p>{filter === "已交卷" ? "交卷后，可以在这里查看成绩和解析。" : filter === "作答中" ? "还没有作答中的试卷。" : "所有试卷都已开始。"}</p>
        <button type="button" onClick={() => setFilter("全部")}>查看全部试卷 →</button></div>}
      {canPrintKeys && <div className="exam-downloads"><a href="/api/grade-six-reviews/math-final-answers?download=1" download>全套答案解析 PDF</a><a href="/api/grade-six-reviews/math-final-pack?download=1" download>逐卷打印包 ZIP</a></div>}
    </section>
    {originals.length > 0 && <section className="exam-library" aria-labelledby="original-library">
      <div className="exam-library-head"><h2 id="original-library">原版作答记录</h2></div>
      <p className="paper-topics">原版的进度和成绩单独保存，可以继续作答或查看解析。</p>
      <ol className="exam-list" aria-label="原版模拟试卷">{originals.map(p => row(p, true))}</ol>
    </section>}
  </>;
}
