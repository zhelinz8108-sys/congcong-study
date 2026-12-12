"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ExamQuestion } from "@/lib/english-term/types";
import { useEnglishKnowledgeSpeech } from "@/components/use-english-knowledge-speech";
import { ChapterLinks, Picture, ReadAloud, type Chapter } from "./common";
import { Focus } from "./focus";
import { Quiz } from "./quiz";
import { Unit } from "./unit";
import s from "./review.module.css";

const tabs = [
  ["unit", "单元复习"], ["focus", "考点串讲"], ["exam", "期末自测"], ["index", "全书索引"],
] as const;

function watchHash(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

function watchChecklist(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("term-checklist", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("term-checklist", callback);
  };
}

function useChecklist(key: string) {
  const [temporary, setTemporary] = useState<string | null>(null);
  const stored = useSyncExternalStore(watchChecklist, () => {
    try { return localStorage.getItem(key) || ""; }
    catch { return null; }
  }, () => "");
  const marks = temporary ?? stored ?? "";
  const done = Array.from({ length: 8 }, (_, i) => i + 1).filter(id => marks.includes(String(id)));
  function toggle(n: number) {
    const next = (done.includes(n) ? done.filter(id => id !== n) : [...done, n]).join("");
    try {
      localStorage.setItem(key, next);
      setTemporary(null);
      window.dispatchEvent(new Event("term-checklist"));
    } catch { setTemporary(next); }
  }
  return { done, toggle, temporary: temporary !== null || stored === null };
}

function Directory({ units, base }: { units: Chapter[]; base: string }) {
  const [query, setQuery] = useState("");
  const search = query.toLowerCase().trim();
  const matches = units.filter(u => [
    u.title, u.theme, "unit " + u.id, u.goal, u.sound.label, ...u.sound.examples,
    ...u.words.flat(), ...u.chunks.flat(), ...u.steps.flatMap(step => Object.values(step)),
    ...u.sections.map(section => section.title), u.writing.task, ...u.dialogue,
  ].some(text => text.toLowerCase().includes(search)));
  return <section className={s.directory}>
    <label>
      <b>教材详解 · 共 {units.reduce((n, unit) => n + unit.sections.length, 0)} 节</b>
      <input type="search" placeholder="搜单词、知识点或单元，如 will" value={query}
        onChange={event => setQuery(event.target.value)} aria-label="搜索全书索引" />
    </label>
    {search && <p role="status">{matches.length ? "找到 " + matches.length + " 个相关单元" : "没有找到，试试更短的词。"}</p>}
    {matches.map(unit => <div className={s.paper} key={unit.id}>
      <a href={"#unit-" + unit.id} className={s.entry}>
        <Picture unit={unit.id} />
        <span><small>Unit {unit.id} · {unit.theme}</small><strong lang="en">{unit.title}</strong></span>
        <b aria-hidden="true">→</b>
      </a>
      <ChapterLinks key={search} unit={unit} base={base} index expand={!!search && matches.length === 1} />
    </div>)}
    <Link className={s.textLink} href={base + "/atlas"} prefetch={false}>阅读配套图册 · 58 页 →</Link>
  </section>;
}

export function TermReview({ subject, profile, units, exam }: {
  subject: string; profile: string; units: Chapter[]; exam: ExamQuestion[];
}) {
  const home = "/subjects/" + subject;
  const base = home + "/english";
  const hash = useSyncExternalStore(watchHash, () => location.hash.slice(1), () => "");
  const tab = tabs.find(([id]) => id === hash)?.[0] ?? "unit";
  const unit = units.find(u => "unit-" + u.id === hash) ?? units[0];
  const { done, toggle, temporary } = useChecklist("term-review:2026:" + subject + ":" + profile);
  const speech = useEnglishKnowledgeSpeech(hash);
  const nav = useRef<HTMLElement>(null);
  const [last, setLast] = useState(1);
  if (tab === "unit" && unit.id !== last) setLast(unit.id);
  useEffect(() => {
    if ((nav.current?.getBoundingClientRect().top ?? 0) < 0) nav.current?.scrollIntoView({ block: "start" });
  }, [tab, unit.id]);
  return <ReadAloud.Provider value={speech}>
    <main className={s.book} data-term-review>
      <div className={s.top}>
        <Link href={home}>← 英语首页</Link>
      </div>
      <header className={s.cover}>
        <Image src="/english-term/cover.webp" width={2021} height={778}
          alt="秋日的校园里，两名同学正在一起读书" unoptimized loading="eager" />
        <div>
          <p>英语 <span> / </span> 六年级上册</p>
          <h1>期末总复习</h1>
          <small>{units.length} 个单元 · {units.reduce((n, u) => n + u.steps.length, 0)} 个重点<span> · {exam.length} 道自测题</span></small>
        </div>
      </header>
      <nav className={s.tabs} ref={nav} aria-label="总复习导航">
        {tabs.map(([id, label]) =>
          <a key={id} href={"#" + (id === "unit" ? "unit-" + last : id)}
            aria-current={tab === id ? "page" : undefined}>{label}</a>)}
      </nav>
      {speech.error && tab !== "exam" && <div className={s.error} role="alert">朗读暂时不可用，可以先看文字。</div>}
      {tab === "unit" && <>
        <div className={s.unitLabel}>
          <b>选单元</b>
          <small>{temporary ? "本次" : "本机"}已复习 {done.length} / {units.length}</small>
        </div>
        <nav className={s.numbers} aria-label="选择复习单元">
          {units.map(u => <a key={u.id} href={"#unit-" + u.id} aria-label={"Unit " + u.id + " " + u.title + (done.includes(u.id) ? " 已复习" : "")}
            aria-current={unit.id === u.id ? "step" : undefined}>{u.id}
            {done.includes(u.id) && <span aria-hidden="true">✓</span>}</a>)}
        </nav>
        <Unit unit={unit} key={unit.id} base={base} done={done.includes(unit.id)} toggle={() => toggle(unit.id)} />
      </>}
      {tab === "focus" && <Focus units={units} />}
      <section className={s.exam} hidden={tab !== "exam"}>
        <h2>期末自测</h2>
        <p>{exam.length} 题，从听力到阅读。做完看分项成绩，再练错题。</p>
        <Quiz questions={exam} final />
      </section>
      <div hidden={tab !== "index"}><Directory units={units} base={base} /></div>
    </main>
  </ReadAloud.Provider>;
}
