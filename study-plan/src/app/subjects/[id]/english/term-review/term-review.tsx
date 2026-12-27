"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useReview } from "@/components/term-review/navigation";
import type { ExamQuestion } from "@/lib/english-term/types";
import { useEnglishKnowledgeSpeech } from "@/components/use-english-knowledge-speech";
import { ReadAloud, type Chapter } from "./common";
import { Focus } from "./focus";
import { Quiz } from "./quiz";
import { Unit } from "./unit";
import s from "@/components/term-review/review.module.css";
import r from "./reader.module.css";

function Directory({ units, base }: { units: Chapter[]; base: string }) {
  const [query, setQuery] = useState("");
  const search = query.toLowerCase().trim();
  const matches = units.filter(u => [
    ...u.index.keywords, u.title, u.theme, "unit " + u.id, u.goal, u.sound.label, u.sound.hint, ...u.sound.examples,
    ...u.words.flat(), ...u.chunks.flat(), ...u.steps.flatMap(step => Object.values(step)),
    ...u.sections.map(section => section.title), ...Object.values(u.mistake),
    u.writing.task, ...u.writing.plan, ...u.writing.model, u.writing.meaning, u.writing.coaching,
    ...u.dialogue, ...u.dialogueMeaning, u.dialogueNote,
  ].some(text => text.toLowerCase().includes(search)));
  return <section id="index" className={s.directory}>
    <h2>全书索引</h2>
    <label>
      教材详解 · 共 {units.reduce((n, unit) => n + unit.sections.length, 0)} 节
      <input type="search" placeholder="搜单词、知识点或单元，如 will" value={query}
        onChange={event => setQuery(event.target.value)} aria-label="搜索全书索引" />
    </label>
    {search && <p role="status">{matches.length ? "找到 " + matches.length + " 个相关单元" : "没有找到，试试更短的词。"}</p>}
    {matches.map(unit => <section key={unit.id} className={r.references}>
      <h3><a href={"#unit-" + unit.id}>Unit {unit.id} · {unit.theme}　<span lang="en">{unit.title}</span> ↑</a></h3>
      <Link href={base + "/term-review/" + unit.id} prefetch={false}>
        逐点精讲与练习 · {unit.index.titles.length} 项<span aria-hidden="true">→</span>
      </Link>
      {search && unit.index.titles.map((title, i) => unit.index.keywords[i].toLowerCase().includes(search) &&
        <Link key={i} prefetch={false} href={base + "/term-review/" + unit.id + "?point=" + (i + 1)}>
          {title}<span aria-hidden="true">→</span>
        </Link>)}
      {unit.sections.map(section => <Link key={section.id} prefetch={false} data-reference={section.id}
        href={base + "/six-knowledge/" + unit.id + "#" + section.id}>
        {section.title}<span aria-hidden="true">→</span>
      </Link>)}
    </section>)}
    <Link className={s.textLink} href={base + "/atlas"} prefetch={false}>阅读配套图册 · 58 页 →</Link>
  </section>;
}

export function TermReview({ subject, profile, units, exam }: {
  subject: string; profile: string; units: Chapter[]; exam: ExamQuestion[];
}) {
  const home = "/subjects/" + subject;
  const base = home + "/english";
  const { done, toggle, hash, temporary } = useReview(units, "term-review:2026:" + subject + ":" + profile);
  const speech = useEnglishKnowledgeSpeech(hash);
  return <ReadAloud.Provider value={speech}>
    <main className={s.book + " " + r.reader} data-term-review id="contents">
      <div className={s.top}>
        <Link href={home}>← 英语首页</Link>
      </div>
      <header className={s.cover}>
        <Image src="/english-term/reading.webp" width={2021} height={778}
          alt="秋日的校园里，两名同学正在一起读书" unoptimized loading="eager" />
        <div>
          <p>英语 <span> / </span> 六年级上册</p>
          <h1>期末总复习</h1>
          <small>译林六上 · {units.reduce((n, u) => n + u.index.titles.length, 0)} 项精讲练习<span> · {exam.length} 道自测题</span></small>
        </div>
      </header>
      <nav className={r.shortcuts} aria-label="总复习页内导航">
        <Link href={base + "/term-review/1"} prefetch={false}>逐点精练</Link>
        <a href="#focus">考点串讲</a>
        <a href="#exam">期末自测</a>
        <Link href={base + "/final-exams"} prefetch={false}>10 套模拟卷</Link>
        <a href="#index">全书索引</a>
        <small>{temporary ? "本次" : "本机"}已复习 {done.length} / {units.length}</small>
      </nav>
      {speech.error && <div className="sr-only" role="alert">朗读暂时不可用，可以先看文字。</div>}
      {units.map(unit => <Unit key={unit.id} unit={unit} base={base}
        done={done.includes(unit.id)} toggle={() => toggle(unit.id)} />)}
      <Focus units={units} />
      <section id="exam" className={s.exam}>
        <h2>期末自测</h2>
        <p>{exam.length} 题，从听力到阅读。做完看分项成绩，再练错题。</p>
        <Quiz questions={exam} final />
      </section>
      <Directory units={units} base={base} />
    </main>
  </ReadAloud.Provider>;
}
