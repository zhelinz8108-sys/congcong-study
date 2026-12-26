"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { LessonPoint } from "@/lib/english-term/types";
import { rememberEnglishUnit } from "@/lib/english-unit-selection";
import { useEnglishKnowledgeSpeech } from "@/components/use-english-knowledge-speech";
import { Example, Listen, Picture, ReadAloud } from "../common";
import s from "@/components/term-review/review.module.css";
import r from "../reader.module.css";
import c from "./points.module.css";

type Props = {
  subject: string; profile: string; unit: number; title: string; theme: string;
  points: LessonPoint[]; initial: number;
};

function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  window.addEventListener("point-progress", update);
  return () => {
    window.removeEventListener("storage", update);
    window.removeEventListener("point-progress", update);
  };
}

function useMarks(key: string, points: LessonPoint[]) {
  const [fallback, setFallback] = useState<string | null>(null);
  const saved = useSyncExternalStore(subscribe, () => {
    try { return localStorage.getItem(key) ?? ""; } catch { return null; }
  }, () => "");
  const value = fallback ?? saved ?? "";
  const marks = points.map((_, i) => value[i] === "+" || value[i] === "-" ? value[i] : ".");
  function mark(point: LessonPoint, correct: boolean) {
    const updated = marks.map((m, i) => point.number === i + 1 ? (correct ? "+" : "-") : m).join("");
    try {
      localStorage.setItem(key, updated);
      setFallback(null);
      window.dispatchEvent(new Event("point-progress"));
    } catch { setFallback(updated); }
  }
  return { marks, mark, temporary: saved === null || fallback !== null };
}

function normalise(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/[‘’]/g, "'").trim()
    .replace(/[!?.。！？]+$/, "").replace(/\s+/g, " ");
}

function Recall({ word, meaning }: { word: string; meaning: string }) {
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState("");
  return <form className={c.recall} onSubmit={event => {
    event.preventDefault();
    if (answer.trim()) setResult(normalise(word) === normalise(answer) ? "拼写正确" : "本课写法为 " + word);
  }}>
    <label>{meaning}
      <input type="text" lang="en" autoComplete="off" spellCheck={false} autoCapitalize="off"
        placeholder="写出本课的英文表达" value={answer}
        onChange={e => { setAnswer(e.target.value); setResult(""); }} />
    </label>
    <button disabled={!answer.trim()} type="submit">核对</button>
    <Listen text={word} label="听读音" />
    <p role="status">{result}</p>
  </form>;
}

function Check({ point, onAnswer }: { point: LessonPoint; onAnswer: (correct: boolean) => void }) {
  const [choice, setChoice] = useState<number>();
  const right = choice === point.answer;
  return <section className={c.check} aria-label="随堂练习">
    <h3>试一试</h3>
    <p>{point.prompt}</p>
    <div className={c.options}>
      {point.options.map((option, i) => <button key={option} type="button"
        aria-pressed={choice === i} disabled={choice !== undefined}
        data-mark={choice === undefined ? "" : i === point.answer ? "right" : choice === i ? "wrong" : ""}
        onClick={() => { setChoice(i); onAnswer(i === point.answer); }}>
        <b>{"ABC"[i]}</b><span>{option}</span>
        {choice !== undefined && (i === point.answer ? "✓" : choice === i ? "×" : null)}
      </button>)}
    </div>
    <div aria-live="polite">
      {choice !== undefined && <div className={c.feedback}>
        <strong>{right ? "答对了！" : "再想一想，正确答案是 " + "ABC"[point.answer] + "。"}</strong>
        <p>{point.why}</p>
        <button type="button" onClick={() => setChoice(undefined)}>重新作答</button>
      </div>}
    </div>
  </section>;
}

export function PointReader({ subject, profile, unit, title, theme, points, initial }: Props) {
  const base = "/subjects/" + subject + "/english";
  const review = base + "/term-review";
  const [number, setNumber] = useState(initial);
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const { marks, mark, temporary } = useMarks("english-points:v1:" + subject + ":" + profile + ":" + unit, points);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => { rememberEnglishUnit(subject, unit); }, [subject, unit]);

  const query = normalise(search);
  const categories = ["词汇", "搭配", "语法", "语音", "交际", "读写"];
  const matches = points.filter(p => (!filter || filter === p.category) && (!query ||
    [p.title, p.rule, p.meaning, p.example, p.prompt, ...p.terms.flat()].some(part => normalise(part).includes(query))));
  const point = matches.find(p => p.number === number) ?? matches[0];
  const speech = useEnglishKnowledgeSpeech(point?.number ?? 0);
  const index = matches.indexOf(point);
  const correct = marks.filter(mark => mark === "+").length;
  const retry = marks.filter(mark => mark === "-").length;

  function change(next: LessonPoint, reset = false) {
    if (reset) { setSearch(""); setFilter(""); }
    setNumber(next.number);
    const url = new URL(window.location.href);
    url.searchParams.set("point", String(next.number));
    window.history.replaceState(null, "", url);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "start" });
    });
  }

  function jump(status: string) {
    const start = point?.number ?? 0;
    const next = [...points.slice(start), ...points.slice(0, start)].find(p => marks[p.number - 1] === status);
    if (next) change(next, true);
  }

  return <ReadAloud.Provider value={speech}>
    <main className={s.book + " " + r.reader + " " + c.page}>
      <nav className={s.top} aria-label="返回">
        <Link href={review + "#unit-" + unit} prefetch={false}>← 期末总复习</Link>
        <Link href={"/subjects/" + subject} prefetch={false}>英语首页</Link>
      </nav>
      <header className={r.lead}>
        <Picture unit={unit} />
        <p className={r.kicker}>译林六上 · 逐点精讲与练习</p>
        <h1 lang="en">{title}</h1>
        <p>Unit {unit}　{theme}</p>
      </header>
      <nav className={s.numbers} aria-label="切换单元">
        {Array.from({ length: 8 }, (_, i) => <Link key={i} href={review + "/" + (i + 1)}
          aria-label={"Unit " + (i + 1)} prefetch={false} aria-current={unit === i + 1 ? "page" : undefined}>{i + 1}</Link>)}
      </nav>
      <div className={c.progress}>
        <div>
          <span>{temporary ? "本次" : "本机"}答对 <strong>{correct} / {points.length}</strong></span>
          {retry > 0 && <button type="button" onClick={() => jump("-")}>订正错题 ({retry})</button>}
          {marks.includes(".") && <button type="button" onClick={() => jump(".")}>练未做题 →</button>}
          {correct === points.length && <strong>本单元全部答对！</strong>}
        </div>
        <progress value={correct} max={points.length} aria-label="本单元已答对" />
      </div>
      <div className={c.find}>
        <input type="search" aria-label="搜本单元知识点" placeholder="搜本单元的词、句型或知识点"
          value={search} onChange={event => { speech.stop(); setSearch(event.target.value); }} />
        <div className={c.filters} role="group" aria-label="选择类别">
          {["", ...categories].map(value => <button key={value} type="button" aria-pressed={value === filter}
            onClick={() => { speech.stop(); setFilter(value); }}>{value || "全部"}</button>)}
        </div>
        {point ? <label className={c.select}>
          <span>目录 · {matches.length} 项</span>
          <select aria-label="选择知识点" value={point.number} onChange={event => change(points[Number(event.target.value) - 1])}>
            {matches.map(p => <option key={p.number} value={p.number}>
              {marks[p.number - 1] === "+" ? "✓ " : marks[p.number - 1] === "-" ? "待订正 · " : ""}
              {p.number}. {p.title}
            </option>)}
          </select>
        </label> : <p role="status">没有匹配的知识点。<button type="button"
          onClick={() => { setFilter(""); setSearch(""); }}>清空筛选</button></p>}
      </div>
      {point && <article className={c.lesson} key={point.number} data-lesson={point.number}>
        <h2 ref={heading} tabIndex={-1}>
          <small>{point.category}　{index + 1} / {matches.length}</small>
          {point.title}
        </h2>
        <p>{point.rule}</p>
        <Example text={point.example} meaning={point.meaning} />
        {speech.error && <p role="alert">暂时无法朗读，可看例句跟读。</p>}
        <Check point={point} onAnswer={right => mark(point, right)} />
        {point.terms.length > 0 && <details className={c.terms}>
          <summary>听写和默写 · {point.terms.length} 项</summary>
          {point.terms.map(([word, meaning]) => <Recall key={word} word={word} meaning={meaning} />)}
        </details>}
        {!!point.practice.length && <nav className={c.practice} aria-label="对应题库">
          <span>同类题</span>
          {point.practice.map(q => <Link key={q.id} prefetch={false}
            href={base + "/extension-practice/unit-" + unit + "?q=" + q.id}>
            {q.kind === "选择题" ? "选择" : "填空"} {q.number}
          </Link>)}
        </nav>}
        <nav className={c.move} aria-label="切换知识点">
          <button type="button" disabled={!index} onClick={() => change(matches[index - 1])}>← 上一条</button>
          {index + 1 < matches.length
            ? <button type="button" onClick={() => change(matches[index + 1])}>下一条 →</button>
            : filter || search ? <button type="button" onClick={() => change(points[0], true)}>返回全部</button>
              : unit < 8 ? <Link href={review + "/" + (unit + 1)} prefetch={false}>去 Unit {unit + 1} →</Link>
                : <Link href={review + "#exam"} prefetch={false}>去期末自测 →</Link>}
        </nav>
      </article>}
    </main>
  </ReadAloud.Provider>;
}
