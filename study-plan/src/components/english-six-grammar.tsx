"use client";

import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";
import type { GrammarExercise, GrammarTopic, GrammarTopicRef } from "@/lib/english-six-grammar";
import type { EnglishLockedRecord } from "@/lib/english-locked-types";
import { useEnglishLocked } from "@/lib/use-english-locked";
import { useEnglishKnowledgeSpeech } from "./use-english-knowledge-speech";
import s from "./english-six-grammar.module.css";

type Progress = ReturnType<typeof useEnglishLocked>;
const twoDigits = (n: number) => String(n).padStart(2, "0");

function Arrow({ back = false }: { back?: boolean }) {
  return <svg width="19" height="19" viewBox="0 0 20 20" aria-hidden="true" fill="none"
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path transform={back ? "rotate(180 10 10)" : undefined} d="M3 10h14m-6-6 6 6-6 6" />
  </svg>;
}

function Notebook() {
  return <svg className={s.art} aria-hidden="true" viewBox="0 0 272 206" fill="none">
    <path d="M29 147Q3 121 29 103C50 91 63 119 37 122C8 126 2 60 81 60" stroke="#c78154" strokeWidth="2" strokeDasharray="4 5"/>
    <ellipse cx="145" cy="181" rx="89" ry="8" fill="#efbe8d"/>
    <g transform="translate(69,21) rotate(-10 69 80)" stroke="#632e1c" strokeWidth="3" strokeLinejoin="round">
      <rect x="1" y="8" width="125" height="153" rx="10" fill="#963822"/>
      <rect x="4" y="2" width="122" height="154" rx="9" fill="#fff9e9"/>
      <path d="M21 151h95" stroke="#c2ac88" strokeWidth="1.6"/>
      <rect width="126" height="146" rx="9" fill="#d25a29"/>
      <path d="M17 1v144" stroke="#632e1c"/>
      <path d="M21 5v135" stroke="#ffb472" strokeWidth="1.5"/>
      <rect x="30" y="26" width="81" height="63" rx="4" fill="#fff9e9" strokeWidth="2"/>
      <text x="70" y="69" textAnchor="middle" fill="#632e1c" stroke="none" fontSize="42" fontWeight="bold" fontFamily="Georgia,serif">Aa</text>
      <path d="M47 78h47" stroke="#dd8555" strokeWidth="2"/>
      <path d="M32 146v22l9-6 9 6v-22" fill="#ffce69"/>
    </g>
    <g transform="translate(217,46) rotate(24)" stroke="#684329" strokeWidth="2.5" strokeLinejoin="round">
      <rect x="0" width="16" height="116" rx="5" fill="#e88b74"/>
      <path d="M0 16h16v100l-8 19-8-19z" fill="#ffce69"/>
      <path d="M0 116h16l-8 19z" fill="#ffe5c3"/>
      <path d="M6 130l2 5 2-5z" fill="#684329"/>
      <path d="M1 12h14v10H1z" fill="#fffcf2"/>
      <path d="M5 25v86" stroke="#fff0b0" strokeWidth="2"/>
    </g>
    <path d="m35 42 3 10 10 3-10 3-3 10-3-10-10-3 10-3zm186 105 3 9 9 3-9 3-3 9-3-9-9-3 9-3z" fill="#e59a33"/>
    <path d="M181 15v10m-5-5h10m56 90v12m-6-6h12" stroke="#ad475b" strokeWidth="3" strokeLinecap="round"/>
  </svg>;
}

function ProgressError({ progress }: { progress: Progress }) {
  if (!progress.error) return null;
  return <div role="alert" className={s.alert}>
    {progress.error} {!progress.ready && <button onClick={() => location.reload()}>重新读取</button>}
  </div>;
}

function Download() {
  return <a className={s.download} href="/api/grade-six-reviews/pep-six-grammar?download=1" download>
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 2v10m-4-4 4 4 4-4M3 13v4h14v-4" />
    </svg>原册 PDF（含答案）
  </a>;
}

function watchUnit(change: () => void) {
  window.addEventListener("hashchange", change);
  return () => window.removeEventListener("hashchange", change);
}

function studyPlan(topics: GrammarTopicRef[], records: Progress["records"]) {
  const ids = topics.flatMap(topic => topic.questionIds);
  const submitted = ids.filter(id => records[id]);
  const mistakes = submitted.filter(id => !records[id].feedback.correct);
  const recent = submitted.reduce<string | undefined>((last, id) =>
    !last || records[id].submittedAt > records[last].submittedAt ? id : last, undefined);
  const incomplete = (topic: GrammarTopicRef) => topic.questionIds.some(id => !records[id]);
  const resume = topics.find(topic => recent && topic.questionIds.includes(recent) && incomplete(topic))
    ?? topics.find(incomplete) ?? topics.find(topic => topic.questionIds.some(id => mistakes.includes(id))) ?? topics[0];
  const complete = submitted.length === ids.length;
  const inProgress = !complete && resume.questionIds.some(id => records[id]);
  const review = complete && mistakes.length > 0;
  const action = review ? "回看错题" : complete ? "复习讲解" : inProgress ? "继续练习" : "开始学习";
  const path = resume.id + (review ? "?view=review" : inProgress ? "?view=practice" : "");
  return { resume, action, path, answered: submitted.length, total: ids.length, correct: submitted.length - mistakes.length };
}

export function GrammarDirectory({ subjectId, topics }: { subjectId: string; topics: GrammarTopicRef[] }) {
  const progress = useEnglishLocked("six-grammar", subjectId);
  const { records, ready } = progress;
  const subject = `/subjects/${subjectId}`;
  const base = subject + "/english/six-grammar/";
  const units = [...new Set(topics.map(topic => topic.unit))];
  const hash = useSyncExternalStore(watchUnit, () => location.hash, () => "");
  const book = studyPlan(topics, records);
  const selected = units.find(unit => hash === `#unit-${unit}`) ?? book.resume.unit;
  const plan = studyPlan(topics.filter(topic => topic.unit === selected), records);

  return <main className={s.page}>
    <nav className={s.nav}><Link href={subject}><Arrow back />英语首页</Link></nav>
    <header className={s.cover}>
      <Notebook />
      <p className={s.eyebrow}>人教 PEP　/　六年级上册</p>
      <h1>六年级语法</h1>
      <p className={s.intro} lang="en">Unit {selected} · {plan.resume.name}</p>
      <div className={s.coverStats}>
        {!ready ? <span>{progress.error ? "进度暂不可用" : "正在读取学习进度…"}</span>
          : book.answered ? <>
            <progress aria-label="全册答题进度" max={book.total} value={book.answered} />
            <span>全册已答 {book.answered} / {book.total} 题　答对 {book.correct} 题</span>
          </> : <span>试着遮住彩色部分再说一遍。</span>}
      </div>
      <Link className={s.primary} href={base + plan.path}>
        {plan.action}<Arrow />
      </Link>
    </header>
    <ProgressError progress={progress} />
    <nav aria-label="选择语法单元" className={s.jumps}>
      {units.map(unit => <a key={unit} id={`unit-${unit}`} href={`#unit-${unit}`}
        aria-current={unit === selected ? "true" : undefined} aria-controls={`topics-${unit}`}>Unit {unit}</a>)}
    </nav>
    {units.map(unit => {
      const lessons = topics.filter(topic => topic.unit === unit);
      return <section className={s.unit} id={`topics-${unit}`} key={unit} hidden={selected !== unit}>
        <h2>
          选一课
          {ready && unit === selected && !!plan.answered && <small>已答 {plan.answered} / {plan.total} 题</small>}
        </h2>
        {lessons.map((topic, i) => {
          const done = topic.questionIds.filter(id => records[id]);
          const wrong = done.filter(id => !records[id].feedback.correct).length;
          return <Link href={base + topic.id} prefetch={false} key={topic.id}>
            <span className={s.index}>{twoDigits(i + 1)}</span>
            <div><h3>{topic.title}</h3>
              {!!done.length && <p>{done.length === topic.questionIds.length ? "已完成" : `已答 ${done.length} / ${topic.questionIds.length} 题`}
                {!!wrong && <span className={s.wrong}>　{wrong} 道错题</span>}
                {done.length === topic.questionIds.length && !wrong && <span className={s.correct}>　全部答对</span>}
              </p>}
            </div>
            <Arrow />
          </Link>;
        })}
      </section>;
    })}
    <footer className={s.footer}>
      <Link href={subject + "/english/grammar"}>小学·初中语法速查<Arrow /></Link>
      <Download />
    </footer>
  </main>;
}

function Example({ note }: { note: GrammarTopic["notes"][number] }) {
  const [translated, setTranslated] = useState(false);
  const [masked, setMasked] = useState(false);
  const speech = useEnglishKnowledgeSpeech(note.example);
  const playing = speech.status === "playing" || speech.status === "loading";
  const parts = note.example.split("*");
  const speak = () => speech.play([{ id: "example", text: parts.join("").replace(/^[AB][:：]\s*/gm, "") }]);
  return <>
    <div className={s.example}>
      <p lang="en">{parts.map((part, i) => i % 2 ?
        <mark key={i}>{masked ? "____" : part}</mark> : part)}</p>
      {translated && <p>{note.zh}</p>}
      <div className={s.tools}>
        {speech.supported && <button type="button" aria-pressed={playing} onClick={playing ? speech.stop : speak}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <path d={playing ? "M3 3h10v10H3z" : "M3 2v12l11-6z"} />
          </svg>
          {playing ? "停止" : "听例句"}
        </button>}
        {parts.length > 1 && <button type="button" aria-pressed={masked} onClick={() => setMasked(!masked)}>
          {masked ? "看答案" : "遮住重点"}
        </button>}
        <button type="button" aria-expanded={translated} onClick={() => setTranslated(!translated)}>
          {translated ? "收起中文" : "看中文"}
        </button>
      </div>
      {speech.error && <p role="status">{speech.error}</p>}
    </div>
    <details className={s.reason}>
      <summary>为什么这样说？</summary>
      <p>{note.detail}</p>
    </details>
  </>;
}

type View = "notes" | "practice" | "review";

export function GrammarLesson({ subjectId, lesson, next, initialView }: {
  subjectId: string; lesson: GrammarTopic; next?: GrammarTopicRef; initialView?: string;
}) {
  const progress = useEnglishLocked("six-grammar", subjectId);
  const { records, ready, busy } = progress;
  const [view, setView] = useState<View>(initialView === "practice" || initialView === "review" ? initialView : "notes");
  const [activeId, setActiveId] = useState("");
  const [step, setStep] = useState(0);
  const last = step === lesson.notes.length - 1;
  const note = lesson.notes[step];
  const [drafts, setDrafts] = useState<Record<string, string[]>>({});
  const top = useRef<HTMLElement>(null);
  const base = `/subjects/${subjectId}/english/six-grammar`;
  const all = lesson.questions;
  const submitted = all.filter(q => records[q.id]);
  const mistakes = submitted.filter(q => !records[q.id].feedback.correct);
  const pending = all.find(q => !records[q.id]);
  const list = view === "review" ? mistakes : all;
  const current = list.find(q => q.id === activeId) ?? (view === "practice" ? pending : undefined) ?? list[0];
  const ordinal = list.indexOf(current);
  const move = (mode: View, question?: GrammarExercise) => {
    setView(mode);
    setActiveId(question?.id ?? "");
    top.current?.scrollIntoView({ block: "start" });
  };
  const turn = (index: number) => {
    setStep(index);
    top.current?.scrollIntoView({ block: "nearest" });
  };
  const nextLink = <Link className={s.secondary} href={next ? base + "/" + next.id : base}>
    {next ? "下一课" : "返回目录"}<Arrow />
  </Link>;
  return <main className={s.page}>
    <nav className={s.nav}><Link href={base + "#unit-" + lesson.unit}><Arrow back />语法目录</Link></nav>
    <header className={s.heading}>
      <p className={s.eyebrow}>Unit {lesson.unit}　/　{lesson.name}</p>
      <h1>{lesson.title}</h1>
      {view === "notes" ? <p>{lesson.goal}</p> : <div className={s.lessonStats}>
        <progress max={all.length} value={submitted.length} aria-label="本课答题进度" />
        <span>{ready ? `已答 ${submitted.length} / ${all.length} 题 · 答对 ${submitted.length - mistakes.length} 题` : `共 ${all.length} 题`}</span>
      </div>}
    </header>
    <nav className={s.tabs} ref={top} aria-label="学习方式">
      <button aria-pressed={view === "notes"} disabled={busy} onClick={() => move("notes")}>知识讲解</button>
      <button aria-pressed={view === "practice"} disabled={busy} onClick={() => move("practice", view === "practice" ? current : ready ? pending : undefined)}>专项练习</button>
      <button aria-pressed={view === "review"} disabled={busy || !mistakes.length} onClick={() => move("review")}>错题回看 {mistakes.length}</button>
    </nav>
    <ProgressError progress={progress} />
    {view === "notes" ? <article className={s.notes}>
      <h2 aria-live="polite" aria-atomic="true"><span>{step + 1} / {lesson.notes.length}</span>{note.heading}</h2>
      <Example key={step} note={note} />
      {last && <aside><strong>易错提醒</strong>{lesson.tip}</aside>}
      <div className={s.actions}>
        <button className={s.secondary} disabled={!step} onClick={() => turn(step - 1)}><Arrow back />上一张</button>
        {!last ? <button className={s.primary} onClick={() => turn(step + 1)}>下一张<Arrow /></button>
          : <button className={s.primary} onClick={() => move("practice", ready ? pending : undefined)}>
            {ready && !pending ? "回看练习" : submitted.length ? "继续练习" : "开始练习"}<Arrow />
          </button>}
      </div>
    </article> : !ready ? (!progress.error && <p role="status">正在读取答题记录…</p>) :
      !current ? <p>本课还没有错题。</p> : <>
        <Exercise key={current.id} question={current} record={records[current.id]} position={all.indexOf(current) + 1}
          total={all.length} progress={progress} draft={drafts[current.id]}
          update={values => setDrafts(previous => ({ ...previous, [current.id]: values }))}
          onSubmit={values => {
            setActiveId(current.id);
            void progress.submit(current.id, current.options.length ? values[0] : values).catch(() => { /* Reported by ProgressError. */ });
          }} />
        <div className={s.paging}>
          <button className={s.secondary} disabled={busy || !ordinal}
            onClick={() => move(view, list[ordinal - 1])}><Arrow back />上一题</button>
          {ordinal < list.length - 1 ? <button className={s.primary} disabled={busy}
            onClick={() => move(view, list[ordinal + 1])}>下一题<Arrow /></button> :
            pending ? <button className={s.primary} disabled={busy || current === pending}
              onClick={() => move("practice", pending)}>继续未答题<Arrow /></button> : nextLink}
        </div>
        <details className={s.palette}>
          <summary>{view === "review" ? `本课错题 · 第 ${ordinal + 1} / ${list.length} 题` : "答题卡"}</summary>
          <nav aria-label="选择题号">
            {list.map(q => {
              const saved = records[q.id];
              const state = saved ? saved.feedback.correct ? "答对" : "答错" : "未答";
              const number = all.indexOf(q) + 1;
              return <button key={q.id} disabled={busy} data-result={state}
                aria-current={current === q ? "step" : undefined} aria-label={`第 ${number} 题，${state}`}
                onClick={() => move(view, q)}>{number}</button>;
            })}
          </nav>
        </details>
      </>}
    <footer className={s.footer}>
      <span>原册第 {lesson.pages} 页</span>
      {view === "notes" && last && nextLink}
    </footer>
  </main>;
}

function Exercise({ question, record, position, total, progress, draft, update, onSubmit }: {
  question: GrammarExercise; record?: EnglishLockedRecord; position: number; total: number;
  progress: Progress; draft?: string[]; update: (answer: string[]) => void; onSubmit: (answer: string[]) => void;
}) {
  const choice = !!question.options.length;
  const parts = question.prompt.split("___");
  const values = record ? (Array.isArray(record.response) ? record.response : [String(record.response)])
    : draft ?? Array<string>(choice ? 1 : parts.length - 1).fill("");
  const feedback = record?.feedback;
  const complete = values.every(value => value.trim().length > 0);
  const wide = question.group.includes("问句") && question.prompt.startsWith("A:");
  return <form className={s.exercise} onSubmit={event => {
    event.preventDefault();
    if (!progress.busy && !record && complete) onSubmit(values);
  }}>
    <div className={s.exerciseTitle}>
      <h2>{question.group}</h2><span>{position} / {total}</span>
    </div>
    {!choice && !record && <p className={s.hint}>每空可以填一个词或短语，按顺序填写。</p>}
    <div className={s.prompt}>
      {parts.map((part, i) => <span key={i}>
        {part.split("*").map((text, j) => j % 2 ? <u key={j}>{text}</u> : text)}
        {i < parts.length - 1 && (choice ? <span className={s.blank}>_____</span> :
          record ? <span className={s.filled} data-correct={feedback?.fields?.[i].correct}>
            {values[i]} {feedback?.fields?.[i].correct ? "✓" : "×"}
          </span> :
          <input type="text" aria-label={`第 ${i + 1} 空`} placeholder={String(i + 1)}
            autoCapitalize="none" autoComplete="off" spellCheck={false} autoCorrect="off" lang="en"
            style={{ width: `min(100%, ${Math.max(wide ? 26 : 10, values[i].length + 3)}ch)` }}
            maxLength={160} required disabled={progress.busy} value={values[i]}
            onChange={event => update(values.map((value, j) => i === j ? event.target.value : value))} />)}
      </span>)}
    </div>
    {choice && <fieldset className={s.choices} disabled={progress.busy || !!record}>
      <legend className="sr-only">请选择正确选项</legend>
      {question.options.map((option, i) => {
        const letter = "ABC"[i];
        const selected = values[0] === letter;
        return <label key={letter} data-selected={selected}
          data-correct={feedback ? feedback.answer.startsWith(letter + ".") || (selected ? false : undefined) : undefined}>
          <input className="sr-only" type="radio" name="choice" value={letter} checked={selected} onChange={() => update([letter])}/>
          <b>{letter}</b>{option}
          {selected && <span>{record ? "你的选择" : "已选"}</span>}
        </label>;
      })}
    </fieldset>}
    {feedback ? <div className={s.feedback} data-correct={feedback.correct} role="status">
      <h3>{feedback.correct ? "答对了" : "再看一看"}{(feedback.total ?? 0) > 1 && ` · 答对 ${feedback.score} / ${feedback.total} 空`}</h3>
      {feedback.fields && feedback.fields.length > 1 ?
        <ol>{feedback.fields.map((field, i) => !field.correct &&
          <li key={i}>第 {i + 1} 空应填 <b>{field.answer}</b></li>)}</ol> :
        <p>参考答案　<b>{feedback.answer}</b></p>}
      <details><summary>看解析</summary><p>{feedback.explanation}</p></details>
    </div> : <div className={s.submit}>
      <button className={s.primary} disabled={!complete || progress.busy}>{progress.busy ? "保存中…" : "提交答案"}</button>
      <p>首次提交后锁定答案，可随时回看解析。</p>
    </div>}
  </form>;
}
