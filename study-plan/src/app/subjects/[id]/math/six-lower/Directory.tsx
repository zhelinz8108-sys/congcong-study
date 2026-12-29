"use client";
import Link from "next/link";
import { useState } from "react";
import {
  prefix,
  scope,
  guides,
  type LowerRecord,
  type Series,
} from "@/lib/six-lower";

export default function Directory({
  series,
  root,
  records,
}: {
  series: Series;
  root: string;
  records: LowerRecord[];
}) {
  const [stage, setStage] = useState(0),
    [status, setStatus] = useState(0);
  const practice = series === "practice",
    mid = series === "midterm";
  const range = mid ? [6, 12] : [10, 15];
  const filters = mid
    ? ["全部进度", "第 1–2 单元", "第 1–3 单元", "第 1–4 单元"]
    : ["全部难度", "常规期末", "综合提高", "毕业冲刺"];
  const list = Array.from({ length: practice ? 7 : 20 }, (_, i) => {
    const n = i + 1,
      url = root + "/" + series + "/" + n;
    const rows = records.filter((r) => r.book === n);
    const done = rows.filter((r) => r.score !== null),
      right = done.filter((r) => r.score === 2).length;
    const grade = done[0]?.score,
      answered = rows[0]?.answered;
    const state = grade != null ? 2 : rows.length ? 1 : 0;
    if (
      !practice &&
      ((stage && stage !== (n <= range[0] ? 1 : n <= range[1] ? 2 : 3)) ||
        (status && status !== state + 1))
    )
      return null;
    return (
      <li key={n} className="lower-card">
        <Link href={url} prefetch={false}>
          <small>
            {practice
              ? `已完成 ${done.length}/100　答对 ${right} 题`
              : scope(series, n)}
          </small>
          <h2>{prefix(series, n)}</h2>
          <p>
            {practice
              ? guides[i]
              : grade != null
                ? `已交卷 · ${grade} 分　答对 ${grade / 2} / 50 题`
                : state
                  ? `未交卷 · 已答 ${answered} / 50 题`
                  : "建议 90 分钟 · 可随时保存"}
          </p>
          <strong>
            {practice
              ? "进入专题"
              : state === 2
                ? "成绩与错题"
                : state
                  ? "继续答题"
                  : "开始答题"}{" "}
            →
          </strong>
        </Link>
        {!practice && (
          <Link className="lower-print" href={url + "/print"} prefetch={false}>
            打印试卷
          </Link>
        )}
      </li>
    );
  }).filter(Boolean);
  return (
    <>
      {!practice && (
        <div className="lower-controls">
          {[filters, ["所有试卷", "未开始", "答题中", "已交卷"]].map(
            (names, i) => (
              <div key={i}>
                {names.map((label, j) => (
                  <button
                    type="button"
                    key={label}
                    aria-pressed={(i ? status : stage) === j}
                    onClick={() => (i ? setStatus(j) : setStage(j))}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ),
          )}
        </div>
      )}
      <ol aria-label="学习目录">{list}</ol>
      {!list.length && <p>这个范围暂时没有符合条件的试卷。</p>}
    </>
  );
}
