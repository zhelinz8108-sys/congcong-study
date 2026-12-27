"use client";
import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { focusList, percent, type Summary } from "@/lib/english-focus";
import s from "./focus.module.css";

const groups = [
  ["t", "按题型练", 0, 16],
  ["k", "按知识点练", 16, 48],
  ["review", "我的复习", 0, 48],
] as const;
const headings = new Map([
  ["t01", "语音与词汇"],
  ["t05", "翻译与句子运用"],
  ["t10", "对话与阅读"],
  ["t14", "表达与听力"],
  ["k01", "时态与动词"],
  ["k11", "词法"],
  ["k21", "句法"],
  ["k29", "单元易错点"],
]);
export function Directory({
  subject,
  initial,
  summaries,
}: {
  subject: string;
  initial?: string;
  summaries: Record<string, Summary>;
}) {
  const base = "/subjects/" + subject;
  const [tab, choose] = useState(initial ?? "t");
  const [search, setSearch] = useState("");
  const [, , start, end] = groups.find((g) => g[0] === tab) ?? groups[0];
  const total = Object.values(summaries);
  const sum = (key: "pending" | "due" | "mistakes") => total.reduce((a, x) => a + x[key].length, 0);
  const review = tab === "review";
  const due = sum("due"),
    pending = sum("pending");
  const query = search.trim().toLowerCase();
  const list = focusList
    .slice(query ? 0 : start, query ? 48 : end)
    .filter(({ title, id }) =>
      query
        ? title.toLowerCase().includes(query)
        : !review || summaries[id].done || summaries[id].pending.length,
    );
  if (review && !query) {
    const priority = (a: Summary) =>
      a.pending.length ? 5 : a.due.length ? 4 : a.weak ? 3 : a.mistakes.length ? 2 : a.missed.length ? 1 : 0;
    list.sort((a, b) => priority(summaries[b.id]) - priority(summaries[a.id]));
  }
  return (
    <main className={s.page} data-focus-home="">
      <nav className={s.back}>
        <Link href={base}>← 英语首页</Link>
        <Link href={base + "/english/final-exams"}>期末模拟卷 →</Link>
      </nav>
      <header className={s.hero}>
        <Image src="/english-knowledge/11.webp" alt="" width={800} height={500} loading="eager" unoptimized />
        <b>译林版 · 六年级上册</b>
        <h1>专项突破</h1>
        <p>48 个专项，每项 30 题</p>
        <p>一次选一个，分三组练。</p>
      </header>
      <div className={s.summary}>
        <strong>已练 {total.filter((g) => g.done || g.pending.length).length} / 48 项</strong>
        {total.some((g) => g.mastered) && <span>已掌握 {total.filter((g) => g.mastered).length} 项</span>}
        <span>待复习 {due} 题</span>
        <span>待订正 {sum("mistakes")} 题</span>
        {!!pending && <span>待自评 {pending} 题</span>}
      </div>
      <div className={s.tabs} role="group" aria-label="选择专项分类">
        {groups.map(([key, name, a, b]) => (
          <button
            key={key}
            aria-pressed={tab === key && !query}
            onClick={() => {
              choose(key);
              setSearch("");
            }}
          >
            {name}
            {key === "review" ? (pending + due ? " · " + (pending + due) : "") : " · " + (b - a)}
          </button>
        ))}
      </div>
      <input
        aria-label="搜索所有专项"
        type="search"
        value={search}
        className={s.search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="搜全部专项，如过去式、句型、听力"
      />
      {review && !query && (
        <p className={s.note}>
          先自评和复习，再练薄弱项。已评至少 5 题且当前正确率低于 85%
          的专项会标为重点练习。错题在次日复习，答对后隔两天再测。连续两组不同题都答对且没有待订正题，标为已掌握。
        </p>
      )}
      {!list.length && (
        <p className={s.empty}>
          {query ? "没有匹配的专项，试试更短的词。" : "练完第一题，就能在这里查看进度、错题和复习安排。"}
        </p>
      )}
      {list.map(({ id, title }) => {
        const x = summaries[id];
        const mode =
          !review || query
            ? ""
            : x.pending.length
              ? "?mode=pending"
              : x.due.length
                ? "?mode=due"
                : x.mistakes.length
                  ? "?mode=wrong"
                  : "";
        return (
          <section key={id} className={s.entry}>
            {!query && !review && headings.has(id) && <h2>{headings.get(id)}</h2>}
            <Link prefetch={false} href={base + "/english/focus/" + id + mode} data-focus-entry={id}>
              <span className={s.index}>{id.slice(1)}</span>
              <span className={s.name}>
                <strong>{title}</strong>
                <small>
                  {(review || query) && (id.startsWith("k") ? "知识点 · " : "题型 · ")}
                  {x.done
                    ? `已评 ${x.done}/30　正确率 ${percent(x.correct, x.done)}`
                    : x.pending.length
                      ? "已有作答"
                      : id === "t15"
                        ? "30 篇 · 范文与自评"
                        : id === "t14"
                          ? "30 题 · 看图表达"
                          : id === "t01" || id === "t16"
                            ? "30 题 · 英音录音"
                            : "30 题 · 基础到拔高"}
                </small>
                {review && x.scheduled > 0 && !x.due.length && <small>后续复习 {x.scheduled} 题</small>}
              </span>
              <span className={s.status}>
                {x.pending.length
                  ? "待自评 " + x.pending.length
                  : x.due.length
                    ? "复习 " + x.due.length
                    : x.weak
                      ? "重点练习"
                      : x.mistakes.length
                        ? "订正 " + x.mistakes.length
                        : x.mastered
                          ? "已掌握"
                          : x.done
                            ? "继续"
                            : "开始"}{" "}
                →
              </span>
            </Link>
          </section>
        );
      })}
    </main>
  );
}
