"use client";

import { useContext } from "react";
import { ReviewQuiz, type Question } from "@/components/term-review/quiz";
import { Listen, ReadAloud } from "./common";
import s from "@/components/term-review/review.module.css";

export function Quiz({ questions, final = false }: { questions: Question[]; final?: boolean }) {
  const speech = useContext(ReadAloud);
  return <ReviewQuiz questions={questions} final={final} language="en" stop={speech?.stop}
    audioPlayer={text => <>
      <Listen text={text} label="听录音" />
      {speech?.status === "error" && <p role="alert">没有听到声音？可以展开原文，请家人读一遍。</p>}
      {!speech?.supported && <p>这台设备暂时无法朗读，可以请家人读给你听。</p>}
      <details className={s.script}><summary>查看听力原文</summary><p lang="en">{text}</p></details>
    </>} />;
}
