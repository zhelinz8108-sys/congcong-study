"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Heading, ReviewTabs, UnitPicker, useReview } from "@/components/term-review/navigation";
import { ReviewQuiz } from "@/components/term-review/quiz";
import type { Unit, Section } from "@/lib/chinese-term/course";
import type { exam } from "@/lib/chinese-term/exam";
import type { methods, sentenceTips } from "@/lib/chinese-term/methods";
import { UnitReview } from "./unit";
import s from "@/components/term-review/review.module.css";
import c from "./chinese.module.css";

type Props = {
  subject: string;
  profile: string;
  units: Unit[];
  sections: Section[];
  exam: typeof exam;
  methods: typeof methods;
  sentences: typeof sentenceTips;
};

function Focus({ base, methods, sentences }: Pick<Props, "methods" | "sentences"> & { base: string }) {
  return <section className={s.exam}>
    <h2>考点串讲</h2>
    <p>先试着回答，再点开看例子。</p>
    <Heading n={1}>读懂再下笔</Heading>
    <div className={s.paper}>
      {methods.map(m => <details className={s.rule} key={m.title}>
        <summary>{m.title}</summary>
        <div className={s.explain}>
          <p>{m.prompt}</p>
          <details className={c.answer}>
            <summary>看示例</summary>
            <p>{m.example}</p>
          </details>
          <p>{m.tip}</p>
          <a className={s.textLink} href={"#unit-" + m.unit}>复习第 {m.unit} 单元 →</a>
        </div>
      </details>)}
    </div>
    <Link className={s.textLink} href={base + "/methods"}>更多阅读答题与写作示范 →</Link>
    <Heading n={2}>句子专项 · {sentences.length} 类</Heading>
    <div className={s.paper}>
      {sentences.map((item, i) => <details className={s.rule} key={item.id}>
        <summary><span className={s.counter}>{String(i + 1).padStart(2, "0")}</span>{item.title}</summary>
        <div className={s.explain}>
          <p>{item.tip}</p>
          <div className={c.example}>{item.example}</div>
          <Link prefetch={false} className={s.textLink} href={base + "/six/study/" + item.id}>去练习 →</Link>
        </div>
      </details>)}
    </div>
    <div className={s.links}>
      <Link href={base + "/annual-knowledge"} prefetch={false}>查全年知识点 →</Link>
      <a href="#exam">开始期末自测 →</a>
    </div>
  </section>;
}

function Directory({ sections, base }: { sections: Section[]; base: string }) {
  const [query, setQuery] = useState("");
  const search = query.trim();
  const filtered = sections.map(({ label, groups }) => ({
    label,
    groups: groups.map(group => ({
      ...group,
      items: group.items.filter(item => [label, group.title, item.title, group.unit ? "第" + group.unit + "单元" : ""]
        .some(field => field.includes(search))),
    })).filter(group => group.items.length),
  })).filter(section => section.groups.length);
  const count = filtered.reduce((n, section) => n + section.groups.reduce((m, group) => m + group.items.length, 0), 0);
  return <section className={s.directory}>
    <label>
      <b>六上资料 · 全书索引</b>
      <input type="search" placeholder="搜课文、题型或习作，如 闰土" value={query}
        onChange={event => setQuery(event.target.value)} aria-label="搜索全书索引" />
    </label>
    <p role="status">{count ? (search ? "找到 " : "共 ") + count + " 项" : "暂时没找到，换个短一点的词试试。"}</p>
    {filtered.map(({ label, groups }) => <details key={label + search} className={s.paper + " " + s.rule} open={!!search}>
      <summary>{label} <span className={s.counter}>{groups.reduce((n, g) => n + g.items.length, 0)} 项</span></summary>
      {groups.map(({ unit, title, items }) => <div className={s.chapters} key={title}>
        {unit && <a className={c.group} href={"#unit-" + unit}>第 {unit} 单元 · {title}<b>回顾 →</b></a>}
        {items.map(item =>
          <Link key={item.id} data-term-material={item.id} prefetch={false} href={base + "/six/study/" + item.id}>
            {item.title}<span aria-hidden="true">→</span>
          </Link>)}
      </div>)}
    </details>)}
    <div className={s.links}>
      <Link href={base + "/six"} prefetch={false}>查看练习进度 →</Link>
      <Link href={base + "/six/mistakes"} prefetch={false}>题库错题本 →</Link>
      <Link href={base + "/annual-knowledge"} prefetch={false}>全年知识点 →</Link>
    </div>
  </section>;
}

export function ChineseReview({ subject, profile, units, sections, exam, methods, sentences }: Props) {
  const home = "/subjects/" + encodeURIComponent(subject);
  const base = home + "/chinese";
  const review = useReview(units, "chinese-review:2026:" + subject + ":" + profile);
  const { tab, unit, done, toggle } = review;
  const lessons = units.reduce((n, u) => n + u.passages.filter(p => p.id.startsWith("lesson-")).length, 0);
  return <main className={s.book + " " + c.review} data-chinese-term>
    <div className={s.top}>
      <Link href={home}>← 语文首页</Link>
    </div>
    <header className={s.cover}>
      <Image src="/chinese-term/cover.webp" width={2061} height={763}
        alt="书页间展开一幅山水画，两个孩子乘舟读山河" unoptimized loading="eager" />
      <div>
        <p>语文 <span> / </span> 六年级上册</p>
        <h1>期末总复习</h1>
        <small>{units.length} 个单元 · {lessons} 篇课文<span> · {exam.length} 道自测题</span></small>
      </div>
    </header>
    <ReviewTabs review={review} />
    {tab === "unit" && <>
      <UnitPicker review={review} units={units} format={id => "第" + id + "单元"} />
      <UnitReview key={unit.id} base={base} unit={unit} done={done.includes(unit.id)}
        toggle={() => toggle(unit.id)} last={unit.id === units.length} />
    </>}
    {tab === "focus" && <Focus base={base} methods={methods} sentences={sentences} />}
    <section className={s.exam} hidden={tab !== "exam"}>
      <h2>期末自测</h2>
      <p>{exam.length} 道题，做完看分项成绩。切换本页板块可继续，刷新后重新开始。</p>
      <ReviewQuiz language="zh" questions={exam} final />
    </section>
    <div hidden={tab !== "index"}><Directory sections={sections} base={base} /></div>
  </main>;
}
