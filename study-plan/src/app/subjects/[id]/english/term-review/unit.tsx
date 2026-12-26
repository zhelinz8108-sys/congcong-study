"use client";

import { useState } from "react";
import Link from "next/link";
import { Example, Listen, Picture, Sound, type Chapter } from "./common";
import { Quiz } from "./quiz";
import s from "@/components/term-review/review.module.css";
import r from "./reader.module.css";

function Vocabulary({ title, entries, href, numbers }: {
  title: string; entries: Chapter["words"]; href: string; numbers: number[];
}) {
  const [hidden, setHidden] = useState(false);
  const [revealed, setRevealed] = useState<string[]>([]);
  return <section className={r.vocabulary}>
    <header>
      <h4>{title}</h4>
      <button type="button" onClick={() => { setHidden(!hidden); setRevealed([]); }}>
        {hidden ? "显示全部中文" : "遮住中文自测"}
      </button>
    </header>
    <ul>{entries.map(([word, meaning], i) => <li key={word}>
      <Listen text={word} />
      <div><b lang="en">{word}</b>{" "}
        {hidden && !revealed.includes(word)
          ? <button type="button" aria-label={"查看 " + word + " 的词义"}
              onClick={() => setRevealed(old => [...old, word])}>看词义</button>
          : <span>{meaning}</span>}
      </div>
      <Link className={r.link} href={href + "?point=" + numbers[i]} prefetch={false}
        aria-label={"精讲与练习 " + word}>讲练 →</Link>
    </li>)}</ul>
  </section>;
}

export function Unit({ unit, base, done, toggle }: {
  unit: Chapter; base: string; done: boolean; toggle: () => void;
}) {
  const { id, steps, goal, mistake, writing, dialogue } = unit;
  const model = writing.model.join(" ");
  const href = base + "/term-review/" + id;
  const link = (n: number, text: string) => <Link className={r.link} prefetch={false}
    href={href + "?point=" + n}>{text} →</Link>;
  return <article className={r.chapter} id={"unit-" + id} data-review-unit={id}>
    <header className={r.lead}>
      <Picture unit={id} />
      <p className={r.kicker}>Unit {id}　{unit.theme}</p>
      <h2 lang="en">{unit.title}</h2>
      <p>{goal}</p>
    </header>
    <Link className={r.allPoints} href={href} prefetch={false}>
      <strong>逐点精讲与练习</strong><span>本单元 {unit.index.titles.length} 项 →</span>
    </Link>
    {dialogue.map((line, i) => <Example key={line} text={line} meaning={unit.dialogueMeaning[i]} />)}
    <p>{unit.dialogueNote}</p>
    {link(unit.index.dialogue, "练情景对话")}

    {steps.map((step, i) => <section key={step.cue} className={r.point} data-review-point={i + 1}>
      <h3><span>{i + 1}</span>{step.cue}</h3>
      <p className={r.rule}>{step.rule}</p>
      <Example text={step.example} meaning={step.meaning} />
      <p>{step.tip}</p>
      <Example text={step.another} meaning={step.note} />
      {link(unit.index.steps[i], "练一练 · " + unit.index.titles[unit.index.steps[i] - 1])}
    </section>)}

    <section className={r.correction}>
      <h3>改一改这句话</h3>
      <p lang="en"><span aria-label="误句">×</span> <s>{mistake.wrong}</s></p>
      <p lang="en"><strong aria-label="正句">✓</strong> <b>{mistake.right}</b></p>
      <p>{mistake.why}</p>
    </section>

    <h3>词汇与发音</h3>
    <Vocabulary title="重点单词" entries={unit.words} href={href} numbers={unit.index.vocabulary} />
    <Vocabulary title="常用短语和句子" entries={unit.chunks} href={href} numbers={unit.index.vocabulary.slice(unit.words.length)} />
    <Sound unit={id} sound={unit.sound} />
    {link(unit.index.sound, "练语音")}

    <section className={r.compose}>
      <h3>写一写</h3>
      <p>{writing.task}</p>
      <ol>{writing.plan.map(part => <li key={part}>{part}</li>)}</ol>
      <h4>参考范文</h4>
      <p lang="en">{model}</p>
      <Listen text={model} label="听范文" />
      <p>{writing.meaning}</p>
      <h4>这篇范文是怎样写的？</h4>
      <p>{writing.coaching}</p>
      {link(unit.index.writing, "练写作思路")}
    </section>

    <details className={r.practice}>
      <summary>随堂小测 · {unit.quiz.length} 题</summary>
      <Quiz questions={unit.quiz} />
      <div className={s.links}>
        <Link href={base + "/extension-practice/unit-" + id} prefetch={false}>再练 5 题 →</Link>
        <Link href={base + "/six?unit=" + id + "&stage=listen"} prefetch={false}>单元听力 →</Link>
      </div>
    </details>
    <footer className={s.unitEnd}>
      <button type="button" aria-pressed={done} onClick={toggle}>
        <span aria-hidden="true">{done ? "✓" : ""}</span>{done ? "已复习" : "标记已复习"}
      </button>
      <a className={s.textLink} href="#contents">返回页首 ↑</a>
    </footer>
  </article>;
}
