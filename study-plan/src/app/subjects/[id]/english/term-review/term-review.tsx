"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ReviewTabs, UnitPicker, useReview } from "@/components/term-review/navigation";
import type { ExamQuestion } from "@/lib/english-term/types";
import { useEnglishKnowledgeSpeech } from "@/components/use-english-knowledge-speech";
import { ChapterLinks, Picture, ReadAloud, type Chapter } from "./common";
import { Focus } from "./focus";
import { Quiz } from "./quiz";
import { Unit } from "./unit";
import s from "@/components/term-review/review.module.css";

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
  const review = useReview(units, "term-review:2026:" + subject + ":" + profile);
  const { tab, unit, done, toggle } = review;
  const speech = useEnglishKnowledgeSpeech(review.hash);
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
      <ReviewTabs review={review} />
      {speech.error && tab !== "exam" && <div className={s.error} role="alert">朗读暂时不可用，可以先看文字。</div>}
      {tab === "unit" && <>
        <UnitPicker review={review} units={units} format={id => "Unit " + id} />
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
