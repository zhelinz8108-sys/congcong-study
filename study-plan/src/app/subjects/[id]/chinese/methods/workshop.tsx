"use client";

import { useState } from "react";
import { ChinesePassage } from "@/components/chinese-passage";
import type { Method } from "@/lib/chinese-methods/model";
import s from "./methods.module.css";

export function Example({ lesson, writing }: { lesson: Method; writing: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <section className={s.paper}>
      <h2>{writing ? "看一段怎么改" : "跟着例题找依据"}</h2>
      <p className={s.question}>{lesson.question}</p>
      <div className={s.passage}>
        <ChinesePassage text={lesson.text} evidence={show ? lesson.evidence : undefined} />
      </div>
      <button className={s.primary} aria-expanded={show} onClick={() => setShow(!show)}>
        {show ? "收起标注与思路" : writing ? "标出关键素材，看构思" : "标出原文依据，看思路"}
      </button>
      {show && <p className={s.explain}>{lesson.reasoning}</p>}
      <details className={s.compare}>
        <summary>{writing ? "对照初稿和修改示范" : "对照易错答案和示范"}</summary>
        <div className={s.weak}>
          <h3>{writing ? "初稿" : "容易丢分的回答"}</h3>
          <p>{lesson.weak}</p>
          <p><b>问题在哪儿？</b>{lesson.why}</p>
        </div>
        <div className={s.model}>
          <h3>{writing ? "这样改" : "可以这样答"}</h3>
          <p>{lesson.answer}</p>
        </div>
      </details>
    </section>
  );
}

export function Practice({ practice, writing }: { practice: Method["practice"]; writing: boolean }) {
  const [draft, setDraft] = useState("");
  const [onPaper, setOnPaper] = useState(false);
  const [review, setReview] = useState(false);
  const [checked, setChecked] = useState<string[]>([]);
  return (
    <section className={s.paper} id="practice">
      <h2>换一段，自己试</h2>
      <p className={s.question}>{practice.question}</p>
      <div className={s.passage}><ChinesePassage text={practice.text} /></div>
      <details className={s.hint}>
        <summary>给我一点提示</summary>
        <p>{practice.hint}</p>
      </details>
      <label htmlFor="draft">{writing ? "我的片段" : "我的回答"}</label>
      <textarea id="draft" value={draft} rows={writing ? 7 : 4} maxLength={4000}
        placeholder="先写一版，对照要点后还可以改。"
        onChange={event => { setDraft(event.target.value); setChecked([]); }} />
      <small>本页草稿 · 离开不保存 · 已写 {Array.from(draft.replace(/\s/g, "")).length} 字（含标点）</small>
      {!review && <label className={s.check}>
        <input type="checkbox" checked={onPaper} onChange={event => setOnPaper(event.target.checked)} />
        我已在纸上作答
      </label>}
      <button className={s.primary} disabled={!review && !onPaper && !draft.trim()} aria-expanded={review}
        onClick={() => setReview(!review)}>
        {review ? "收起参考，继续修改" : "看参考，逐项自查"}
      </button>
      {review && <>
        <div className={s.model}>
          <h3>{writing ? "参考写法" : "参考回答"}</h3>
          <p>{practice.answer}</p>
        </div>
        <h3>我的答案做到了吗？</h3>
        {practice.checks.map(point => <label className={s.check} key={point}>
          <input type="checkbox" checked={checked.includes(point)} onChange={event => setChecked(
            event.target.checked ? [...checked, point] : checked.filter(value => value !== point)
          )} />
          {point}
        </label>)}
        <p className={s.explain} role="status">
          已自查 {checked.length} / {practice.checks.length} 项。
          {checked.length === practice.checks.length ? "试着合上参考，用自己的话再说一遍。" : "有没写到的地方，可以回到上面补一句。"}
        </p>
      </>}
    </section>
  );
}
