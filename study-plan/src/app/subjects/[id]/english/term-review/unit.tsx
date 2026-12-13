"use client";

import { useState } from "react";
import Link from "next/link";
import { ChapterLinks, Heading, Listen, Picture, Sample, Sound, type Chapter } from "./common";
import { Quiz } from "./quiz";
import s from "@/components/term-review/review.module.css";

function WordCards({ unit }: { unit: Chapter }) {
  const [phrases, setPhrases] = useState(false);
  const [show, setShow] = useState(false);
  const [revealed, setRevealed] = useState<string[]>([]);
  const [all, setAll] = useState(false);
  const items = phrases ? unit.chunks : unit.words;
  return <div className={s.words}>
    <div className={s.switchRow}>
      <div className={s.toggle}>
        <button aria-pressed={!phrases} onClick={() => setPhrases(false)}>单词 {unit.words.length}</button>
        <button aria-pressed={phrases} onClick={() => setPhrases(true)}>短语 {unit.chunks.length}</button>
      </div>
      <button className={s.textLink} onClick={() => { setShow(!show); setRevealed([]); }}>
        {show ? "遮住中文" : "显示中文"}
      </button>
    </div>
    {(all ? items : items.slice(0, 4)).map(([word, meaning]) => {
      const visible = show !== revealed.includes(word);
      return <div className={s.word} key={word}>
        <Listen text={word} />
        <button onClick={() => setRevealed(old => old.includes(word) ? old.filter(w => w !== word) : [...old, word])}
          aria-expanded={visible}>
          <b lang="en">{word}</b>
          {visible ? <span>{meaning}</span> : <span className={s.mask}>看词义</span>}
        </button>
      </div>;
    })}
    <button className={s.more} onClick={() => setAll(!all)} aria-expanded={all}>
      {all ? "收起" : "再看 " + (items.length - 4) + (phrases ? " 个短语" : " 个单词") + " ↓"}
    </button>
  </div>;
}

export function Unit({ unit, base, done, toggle }: {
  unit: Chapter; base: string; done: boolean; toggle: () => void;
}) {
  const { id, steps, goal, mistake, writing, dialogue } = unit;
  return <article data-review-unit={id}>
    <section className={s.intro}>
      <div className={s.lead}>
        <Picture unit={id} />
        <div className={s.sceneCopy}>
          <p>Unit {id} <span>·</span> {unit.theme}</p>
          <h2 lang="en">{unit.title}</h2>
          <div>{goal}</div>
        </div>
      </div>
      <div className={s.dialogue}>
        <b>开口说一说</b>
        <Sample text={dialogue[0]} />
        <details>
          <summary>看看怎么回答</summary>
          <Sample text={dialogue[1]} />
        </details>
      </div>
    </section>
    <Heading n={1}>考点拆解</Heading>
    <div className={s.paper}>
      {steps.map((step, i) => <details className={s.rule} key={step.cue} open={i === 0}>
        <summary><span className={s.counter}>{i + 1}</span>{step.cue}</summary>
        <div className={s.explain}>
          <p>{step.rule}</p>
          <Sample text={step.example} />
          <p>{step.tip}</p>
        </div>
      </details>)}
    </div>
    <aside className={s.fix}>
      <b>找出句子里的小错误</b>
      <p lang="en"><span>×</span>{mistake.wrong}</p>
      <details><summary>查看改法</summary>
        <p lang="en"><span>✓</span>{mistake.right}</p>
        <p>{mistake.why}</p>
      </details>
    </aside>

    <Heading n={2}>记词练耳</Heading>
    <WordCards unit={unit} />
    <Sound unit={id} sound={unit.sound} />

    <Heading n={3}>写一写</Heading>
    <section className={s.writing}>
      <h4>{writing.task}</h4>
      <ol>{writing.plan.map((part, i) => <li key={part}><span>{i + 1}</span>{part}</li>)}</ol>
      <details><summary>对照范文</summary>
        <div>{writing.model.map(line => <p key={line} lang="en">{line}</p>)}</div>
        <Listen text={writing.model.join(" ")} label="听范文" />
      </details>
    </section>

    <ChapterLinks unit={unit} base={base} />

    <Heading n={4}>不看提示，试一试</Heading>
    <Quiz questions={unit.quiz} />
    <div className={s.links}>
      <Link href={base + "/extension-practice/unit-" + id} prefetch={false}>再练 5 题 →</Link>
      <Link href={base + "/six?unit=" + id + "&stage=listen"} prefetch={false}>单元听力 →</Link>
      <a href="#index">全书索引 →</a>
    </div>
    <footer className={s.unitEnd}>
      <button type="button" aria-pressed={done} onClick={toggle}>
        <span aria-hidden="true">{done ? "✓" : ""}</span>{done ? "已复习" : "标记已复习"}
      </button>
      <a className={s.primary} href={id < 8 ? "#unit-" + (id + 1) : "#exam"}>{id < 8 ? "下一单元" : "期末自测"} →</a>
    </footer>
  </article>;
}
