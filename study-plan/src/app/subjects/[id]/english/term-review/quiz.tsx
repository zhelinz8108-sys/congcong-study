"use client";

import { useContext, useRef, useState } from "react";
import type { CheckQuestion, ExamQuestion } from "@/lib/english-term/types";
import { Listen, ReadAloud } from "./common";
import s from "./review.module.css";

type Question = CheckQuestion & Partial<Pick<ExamQuestion, "audio" | "unit" | "skill" | "passage">>;

export function Quiz({ questions, final = false }: { questions: Question[]; final?: boolean }) {
  const [round, setRound] = useState(questions);
  const [answers, setAnswers] = useState<number[]>([]);
  const [index, setIndex] = useState(0);
  const top = useRef<HTMLDivElement>(null);
  const speech = useContext(ReadAloud);
  const current = round[index];
  const picked = answers[index];
  const finished = index === round.length;
  const wrong = round.filter((q, i) => answers[i] !== undefined && answers[i] !== q.answer);
  const correct = answers.length - wrong.length;
  function goTo(next: number) {
    speech?.stop();
    setIndex(next);
    top.current?.focus({ preventScroll: true });
    top.current?.scrollIntoView({ block: "start" });
  }
  function restart(items: Question[]) {
    setRound(items);
    setAnswers([]);
    goTo(0);
  }

  return <div className={s.quiz} tabIndex={-1} ref={top}>
    {finished ? <>
      <header className={s.score}>
        <span>{wrong.length ? "剩下的题，再试一次" : "这一轮全对了！"}</span>
        <h3>答对 {correct} / {round.length} 题</h3>
        <div className={s.buttons}>
          {wrong.length > 0 && <button className={s.primary} onClick={() => restart(wrong)}>重练错题</button>}
          <button className={s.secondary} onClick={() => restart(questions)}>重新开始</button>
        </div>
      </header>
      {final && round === questions && <div className={s.breakdown}>
        <h3 className={s.missed}>看看哪类题还要练</h3>
        {[...new Set(questions.map(q => q.skill))].map(skill => {
          const total = questions.filter(q => q.skill === skill).length;
          const hits = total - wrong.filter(q => q.skill === skill).length;
          return <div key={skill}>
            <span>{skill}</span><progress aria-label={skill + "答对题数"} value={hits} max={total} />
            <b>{hits} / {total}</b>
          </div>;
        })}
      </div>}
      {wrong.length > 0 && <h3 className={s.missed}>错题回顾</h3>}
      {wrong.map(q => <article className={s.correction} key={q.prompt}>
        {q.unit && <a href={"#unit-" + q.unit}>回顾 Unit {q.unit} →</a>}
        <b>{q.prompt}</b>
        <p>正确答案　{q.options[q.answer]}</p>
        <p>{q.why}</p>
      </article>)}
    </> : <>
      <header className={s.quizTop}>
        <b>{current.skill || "单元小测"}　{index + 1} / {round.length}</b>
        <span>已答对 {correct} 题</span>
      </header>
      <progress value={answers.length} max={round.length} aria-label="答题进度" />
      <div key={index} className={s.question} aria-live="polite">
        {current.audio && <>
          <Listen text={current.audio} label="听录音" />
          {speech?.status === "error" && <p role="alert">没有听到声音？可以展开原文，请家人读一遍。</p>}
          {!speech?.supported && <p>这台设备暂时无法朗读，可以请家人读给你听。</p>}
          <details className={s.script}><summary>查看听力原文</summary><p lang="en">{current.audio}</p></details>
        </>}
        {current.passage && <blockquote lang="en">{current.passage}</blockquote>}
        <h3>{current.prompt}</h3>
        {current.options.map((choice, i) => {
          const state = picked === undefined ? "" : i === current.answer ? "right" : i === picked ? "wrong" : "";
          return <button key={choice} disabled={picked !== undefined} data-feedback={state}
            className={s.option} onClick={() => { speech?.stop(); setAnswers([...answers, i]); }}>
            <span>{String.fromCharCode(65 + i)}</span>{choice}
            {state && <b>{state === "right" ? "✓" : "×"}</b>}
          </button>;
        })}
        {picked !== undefined && <>
          <div className={s.feedback} data-feedback={picked === current.answer ? "right" : "wrong"}>
            <b>{picked === current.answer ? "答对了！" : "再看一眼，选 " + String.fromCharCode(65 + current.answer)}</b>
            <p>{current.why}</p>
          </div>
          <div className={s.buttons}>
            {final && current.unit && <a className={s.textLink} href={"#unit-" + current.unit}>复习 Unit {current.unit}</a>}
            <button className={s.primary} onClick={() => goTo(index + 1)}>
              {index + 1 < round.length ? "下一题 →" : "查看结果"}
            </button>
          </div>
        </>}
      </div>
    </>}
  </div>;
}
