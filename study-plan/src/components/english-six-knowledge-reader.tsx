"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { AnnualSectionSummary } from "@/lib/annual-knowledge";
import { rememberEnglishUnit } from "@/lib/english-unit-selection";
import { scenes } from "@/lib/english-knowledge-guide";
import type {
  EnglishSixKnowledgeInline, EnglishSixKnowledgeSection, EnglishSixKnowledgeUnit,
} from "@/lib/english-six-knowledge";
import { speechForRuns } from "@/lib/english-six-knowledge-speech";
import { KnowledgePicture } from "./english-knowledge-picture";
import { InlineText, KnowledgeReference, ReadingFrame, type ReaderUnitLink } from "./english-six-knowledge";
import { KnowledgeAudioProvider, useKnowledgeSpeech } from "./english-six-knowledge-audio";
import s from "./english-six-knowledge.module.css";

// The answer is a phrase in the illustrated model sentence, never a graded bank answer.
const prompts: Record<number, { answer: string; choices: string[]; hint: string }> = {
  1: { answer: "cheering", choices: ["cheer", "cheering", "cheered"], hint: "正在加油，are 后面用动词的 -ing 形式。" },
  2: { answer: "gave", choices: ["gave", "give", "giving"], hint: "问题问的是过去的事，give 的过去式是 gave。" },
  3: { answer: "how to", choices: ["how", "to how", "how to"], hint: "“怎样使用”可以说 how to use。" },
  4: { answer: "a plate of", choices: ["a cup of", "a plate of", "a glass of"], hint: "看看桌上的饺子，用 plate 表示“一盘”。" },
  5: { answer: "pick up", choices: ["pick up", "picks up", "picking up"], hint: "can 后面用动词原形，pick up 表示“捡起”。" },
  6: { answer: "saves", choices: ["save", "saving", "saves"], hint: "骑车这件事作主语，动词要用第三人称单数。" },
  7: { answer: "into", choices: ["at", "into", "on"], hint: "把旧物变成新东西，用 turn … into …。" },
  8: { answer: "were", choices: ["were", "was", "is"], hint: "老照片说的是过去，buildings 是复数。" },
};

function Listen({ text, label }: { text: string; label: string }) {
  const speech = useKnowledgeSpeech();
  if (!text || !speech.supported) return null;
  const active = speech.activeItemId === label;
  const playing = active && (speech.status === "loading" || speech.status === "playing");
  return <button type="button" className={s.listen} aria-pressed={playing}
    onClick={() => playing ? speech.stop() : speech.play([{ id: label, text }])}>
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {playing ? <rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor" /> :
        <path d="M3 9h4l5-4v14l-5-4H3z M16 8a6 6 0 0 1 0 8 M19 5a10 10 0 0 1 0 14" />}
    </svg>
    {playing ? "停止" : label}
  </button>;
}

function PictureChallenge({ number, hidden }: { number: number; hidden: boolean }) {
  const { question, model, meaning } = scenes[number];
  const { answer, choices, hint } = prompts[number];
  const [choice, choose] = useState("");
  const [before, after] = model.split(answer);
  const correct = choice === answer;
  return <figure hidden={hidden} className={s.studyCard} data-picture-prompt={number}>
    <KnowledgePicture scene={number} eager />
    <figcaption>
      <div className={s.studyTools}><strong>看图选一选</strong><Listen text={question} label="听问题" /></div>
      <p className={s.question} lang="en">{question}</p>
      <p className={s.sentence} lang="en">{before}<mark>{correct ? answer : "____"}</mark>{after}</p>
      <div className={s.choices} role="group" aria-label="选词补全句子">
        {choices.map(option => <button type="button" key={option} lang="en"
          aria-pressed={choice === option} disabled={correct} onClick={() => choose(option)}>{option}</button>)}
      </div>
      <div role="status" className={s.feedback} data-success={correct}>
        {choice && <p><strong>{correct ? "选对了！" : "再试试。"}</strong>{hint}</p>}
      </div>
      {correct && <div className={s.studyTools}>
        <Listen text={model} label="听完整句" />
        <details><summary>看中文</summary>{meaning}</details>
      </div>}
    </figcaption>
  </figure>;
}

type Runs = EnglishSixKnowledgeInline[];
type Field = { runs: Runs; label?: Runs };
type Card = { topic: string; fields: Field[] };
const plain = (runs: Runs) => runs.map(run => run.text).join("").trim();

// Keep examples with their own explanation, and comparison cells in source order.
// Never merge cards by the English alone: the same expression can have several uses.
function cardsFor(section: EnglishSixKnowledgeSection) {
  const cards: Card[] = [];
  const seen = new Set<string>();
  let topic = "";
  function add(fields: Field[]) {
    fields = fields.filter(field => plain(field.runs));
    const key = fields.map(field => plain(field.runs)).join("\n").replace(/\s+/gu, " ");
    if (!key || seen.has(key)) return;
    seen.add(key);
    cards.push({ topic, fields });
  }
  for (const block of section.blocks) {
    switch (block.kind) {
      case "heading": topic = block.text; break;
      case "paragraph": add([{ runs: block.runs }]); break;
      case "callout": add(block.paragraphs.map(runs => ({ runs }))); break;
      case "table":
        for (const row of block.rows) {
          add(row.map((runs, index) => ({ runs, label: block.headers?.[index] })));
        }
        break;
    }
  }
  return cards;
}

function CardFace({ card }: { card: Card }) {
  const { supported } = useKnowledgeSpeech();
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const lead = card.fields.find(field => !/^[\d.、()（） ]+$/.test(plain(field.runs))) ?? card.fields[0];
  const text = plain(lead.runs);
  // Only separate an unambiguous trailing gloss or a new line. Leave mixed
  // grammar explanations intact so a correction never becomes a model answer.
  const cue = text.split(/\n|(?<=[.!?])\s*(?=\p{Script=Han})|(?=[（(]\s*\p{Script=Han})/u, 1)[0].trim();
  const split = !!cue && /[a-z]/i.test(cue) && !/\p{Script=Han}/u.test(cue) && cue.length < text.length;
  const front = split ? [{ text: cue }] : lead.runs;
  const audio = (open ? card.fields.flatMap(field => speechForRuns(field.runs)) : speechForRuns(front)).join("\n");
  const extra = card.fields.length > 1 || split || text.length > 100;
  return <div className={s.face}>
    <div className={s.recall} aria-live="polite">
      {hidden ? <span>{audio && supported ? "听一听，再试着说出来。" : "还记得卡片上的内容吗？"}</span> : open ?
        card.fields.map(({ label, runs }, index) => <div key={index}>
          {label && <small><InlineText runs={label} /></small>}
          <InlineText runs={runs} />
        </div>) :
        <div className={s.cue} data-folded={extra}>{lead.label && <small><InlineText runs={lead.label} /></small>}<InlineText runs={front} /></div>}
    </div>
    <div className={s.studyTools}>
      <Listen text={audio} label="听一听" />
      <button type="button" aria-pressed={hidden} onClick={() => setHidden(!hidden)}>{hidden ? "显示内容" : "遮住自测"}</button>
      {extra && !hidden && <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "收起" : split && /\p{Script=Han}/u.test(text) ? "看释义" : "展开看完整内容"}</button>}
    </div>
  </div>;
}

function SectionCards({ section }: { section: EnglishSixKnowledgeSection }) {
  const cards = useMemo(() => cardsFor(section), [section]);
  const [index, setIndex] = useState(0);
  const [limit, setLimit] = useState(3);
  const count = Math.min(limit, cards.length);
  const more = Math.min(3, cards.length - count);
  const { stop } = useKnowledgeSpeech();
  function move(step: number) {
    stop();
    setIndex(index + step);
  }
  return <section className={s.studyCard} aria-label={section.title} data-study-section={section.id}>
    {cards[index]?.topic && <h2>{cards[index].topic}</h2>}
    {cards[index] ? <CardFace key={index} card={cards[index]} /> : <p>打开原文，看看这一节的内容。</p>}
    {cards.length > 1 && <nav className={s.cardNav} aria-label="本节卡片">
      <button type="button" disabled={!index} onClick={() => move(-1)}>← 上一张</button>
      <span aria-live="polite">{index + 1} / {count}</span>
      {index === count - 1 && more ?
        <button type="button" onClick={() => { setLimit(count + more); move(1); }}>再学 {more} 张</button> :
        <button type="button" disabled={index === cards.length - 1} onClick={() => move(1)}>下一张 →</button>}
    </nav>}
  </section>;
}

type ReaderProps = {
  subjectId: string;
  unit: EnglishSixKnowledgeUnit;
  units: ReaderUnitLink[];
  spring?: { label: string; image: string; subtitle: string; prompt?: string };
  related: AnnualSectionSummary[];
};

function subscribeHash(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

function UnitReader(props: ReaderProps) {
  const { unit, subjectId, spring } = props;
  useEffect(() => {
    if (!spring) rememberEnglishUnit(subjectId, unit.number);
  }, [subjectId, unit.number, spring]);
  const hash = useSyncExternalStore(subscribeHash, () => location.hash.slice(1), () => "");
  const english = `/subjects/${subjectId}/english`;
  const base = english + (spring ? "/six-b" : "/six-knowledge");
  const directory = spring ? base + "/knowledge" : base;
  const practice = spring ? `${base}/${unit.number}/practice` : `${english}/extension-practice/unit-${unit.number}`;
  const label = spring?.label ?? `Unit ${unit.number}`;
  const hasPicture = !spring || !!spring.prompt;
  // Keep existing #spring-N-sN bookmarks on the complete, read-aloud text.
  const cardId = spring ? hash.replace(/^learn-/, "") : hash;
  const cardHash = (id: string) => "#" + (spring ? "learn-" : "") + id;
  const index = Math.max(hasPicture ? -1 : 0, unit.sections.findIndex(section => section.id === cardId));
  const current = unit.sections[index];
  const next = unit.sections[index + 1];
  const [original, setReference] = useState(false);
  const reference = spring ? hash === "text" || hash.startsWith("spring-") : original;
  function changeMode() {
    if (!spring) setReference(!reference);
    else if (reference) location.hash = cardHash(current?.id ?? "picture");
    else location.hash = current?.id ?? "text";
  }
  const returnToCards = useCallback(() => setReference(false), []);
  const heading = useRef<HTMLHeadingElement>(null);
  const { stop, error } = useKnowledgeSpeech();
  useEffect(() => {
    stop();
    if (hash === "text") window.scrollTo(0, 0);
    else if (reference && current) document.getElementById(current.id)?.scrollIntoView();
    else if (hash) {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "nearest" });
    }
  }, [hash, current, reference, stop]);

  return <>
    <header className={s.readerHeader}>
      <h1 tabIndex={-1} ref={heading} lang="en"><span>{label}</span>{unit.title}</h1>
      <Link href={directory} prefetch={false}>全部单元</Link>
    </header>
    {spring ? <Link className={s.pointLink} prefetch={false} href={base + "?lesson=" + unit.number}>
      {label} · 练习目录 →
    </Link> : <Link className={s.pointLink} prefetch={false} href={`/subjects/${subjectId}/english/term-review/${unit.number}`}>
      Unit {unit.number} · 逐点精讲与练习 →
    </Link>}
    <div className={s.mode}>
      {reference ? <strong>单元原文</strong> :
        <select aria-label="选择本单元章节" value={current?.id ?? "picture"} onChange={event => { location.hash = cardHash(event.target.value); }}>
          {hasPicture && <option value="picture">看图说一句</option>}
          {unit.sections.map((section, i) => <option key={section.id} value={section.id}>{i + 1}/{unit.sections.length} · {section.title}</option>)}
        </select>}
      <button type="button" onClick={changeMode}>{reference ? "返回学习卡" : "查看原文"}</button>
    </div>
    <div className={s.guided} hidden={reference}>
      {spring ? hasPicture && !current && <figure className={s.studyCard} data-picture-prompt={unit.number}>
        <Image src={spring.image} width={762} height={508} unoptimized loading="eager" alt={spring.subtitle} />
        <figcaption>
          <div className={s.studyTools}><strong>{spring.subtitle}</strong><Listen text={unit.title} label="听标题" /></div>
          <p className={s.question}>{spring.prompt}</p>
        </figcaption>
      </figure> : <PictureChallenge number={unit.number} hidden={!!current} />}
      {current && <SectionCards key={current.id} section={current} />}
      {error && <p role="alert">{error}</p>}
      <nav className={s.stepNav} aria-label="学习步骤">
        {current ? (index > 0 || hasPicture) && <a href={cardHash(unit.sections[index - 1]?.id ?? "picture")}>{index ? "← 上一节" : "← 回到图片"}</a> :
          <Link href={spring ? `${base}/${unit.number}/picture` : practice} prefetch={false}>练 5 题</Link>}
        {next ? <a href={cardHash(next.id)}>{current ? "下一节" : "开始学第 1 节"} →</a> :
          <Link href={practice} prefetch={false}>练一练本单元 →</Link>}
      </nav>
    </div>
    <div className={s.reference} hidden={!reference}>
      <KnowledgeReference unit={unit} units={props.units} related={props.related}
        base={base} directory={directory} spring={!!spring} returnToCards={returnToCards} />
    </div>
  </>;
}

export default function EnglishSixKnowledgeReader(props: ReaderProps) {
  const lowerHome = props.spring ? `/subjects/${props.subjectId}/english/six-b?lesson=${props.unit.number}` : undefined;
  return <ReadingFrame subjectId={props.subjectId} readerUnit={props.unit.number} lowerHome={lowerHome}>
    <KnowledgeAudioProvider key={props.unit.number} unit={props.unit}>
      <UnitReader {...props} />
    </KnowledgeAudioProvider>
  </ReadingFrame>;
}
