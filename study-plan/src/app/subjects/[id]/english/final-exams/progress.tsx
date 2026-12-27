"use client";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { examRevision, itemCount, writtenCount, type Assessment } from "@/lib/english-finals";

export type Attempt = {
  answers: string[]; essay: string; report: Assessment | null; rubric: string[];
};
export function blank(count = itemCount): Attempt {
  return { answers: Array(count).fill(""), essay: "", report: null, rubric: ["", "", "", ""] };
}
export function score(attempt: Attempt) {
  if (!attempt.report || attempt.rubric.includes("")) return null;
  return attempt.rubric.reduce((sum, n) => sum + Number(n), attempt.report.score);
}
const temporary = new Map<string, string>();
const event = "english-exam-progress";
const subscribe = (update: () => void) => {
  window.addEventListener(event, update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener(event, update);
    window.removeEventListener("storage", update);
  };
};
const server = () => null;
function useStoredAttempt(key: string, count: number) {
  const read = useCallback(() => {
    if (temporary.has(key)) return temporary.get(key)!;
    try { return localStorage.getItem(key) ?? ""; } catch { return ""; }
  }, [key]);
  const data = useSyncExternalStore(subscribe, read, server);
  const attempt = useMemo(() => {
    if (data) {
      try {
        const value = JSON.parse(data) as Attempt;
        if (Array.isArray(value.answers) && value.answers.length === count && value.answers.every(a => typeof a === "string")
          && typeof value.essay === "string" && Array.isArray(value.rubric) && value.rubric.length === 4
          && (!value.report || value.report.marks?.length === count)) return value;
      } catch { /* A damaged browser record must not block the paper. */ }
    }
    return blank(count);
  }, [data, count]);
  return { data, attempt };
}
export function useAttempt(profile: string, number: number) {
  const key = `english:finals:2026:v${examRevision}:${profile}:${number}`;
  const { data, attempt } = useStoredAttempt(key, number > 10 ? writtenCount : itemCount);
  function save(value: Attempt) {
    const encoded = JSON.stringify(value);
    try {
      localStorage.setItem(key, encoded);
      temporary.delete(key);
    } catch {
      temporary.set(key, encoded);
    }
    window.dispatchEvent(new Event(event));
  }
  return { attempt, save, ready: data !== null, temporary: data !== null && temporary.has(key) };
}
export function PaperStatus({ profile, number }: { profile: string; number: number }) {
  const { attempt } = useAttempt(profile, number);
  const total = score(attempt);
  const done = [...attempt.answers, attempt.essay].filter(x => x.trim()).length;
  return <strong>{total !== null ? `总分 ${total} / 100 · 看解析` : attempt.report
    ? `客观题 ${attempt.report.score} / 90 · 作文待评` : done ? `继续答题 · 已答 ${done} / ${attempt.answers.length + (number > 10 ? 0 : 1)}` : "开始答题"}</strong>;
}

// Never score a previous edition against a new answer key, even if the lengths match.
type HistoryProps = { profile: string; number: number };
export function PreviousAttempt(props: HistoryProps) {
  return <>
    <SavedPaper {...props} revision={2} />
    {props.number <= 10 && <SavedPaper {...props} revision={1} />}
  </>;
}
function SavedPaper({ profile, number, revision }: HistoryProps & { revision: 1 | 2 }) {
  const count = revision === 1 ? 65 : number > 10 ? writtenCount : itemCount;
  const { attempt } = useStoredAttempt(`english:finals:2026:v${revision}:${profile}:${number}`, count);
  const { essay, answers, report } = attempt;
  if (!essay && !report && !answers.some(a => a.trim())) return null;
  const total = score(attempt);
  return <details data-old-exam="">
    <summary>查看{revision === 1 ? "初版" : "上一版"}作答记录 · {total !== null ? `总分 ${total} / 100` :
      report ? `客观题 ${report.score} / 90` : "未交卷"}</summary>
    <p>以下为当前浏览器保存的旧卷记录。部分题目已更新，旧答案和成绩不会计入本次练习。</p>
    {answers.map((a, i) => {
      const mark = report?.marks[i];
      if (!a.trim() && !mark) return null;
      return <p key={i}>{i + 1}. {a || "未作答"}
        {mark && Array.isArray(mark.answers) && (mark.correct ? " ✓" : <>　参考答案 {mark.answers.join(" / ")}<br />{mark.why}</>)}</p>;
    })}
    {essay && <p>{count + 1}. {essay}</p>}
  </details>;
}
