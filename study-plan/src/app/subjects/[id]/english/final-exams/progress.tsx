"use client";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { Assessment } from "@/lib/english-finals";

export type Attempt = {
  answers: string[]; essay: string; report: Assessment | null; rubric: string[];
};
export function blank(): Attempt {
  return { answers: Array(65).fill(""), essay: "", report: null, rubric: ["", "", "", ""] };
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
export function useAttempt(profile: string, number: number) {
  const key = `english:finals:2026:v1:${profile}:${number}`;
  const read = useCallback(() => {
    if (temporary.has(key)) return temporary.get(key)!;
    try { return localStorage.getItem(key) ?? ""; } catch { return ""; }
  }, [key]);
  const data = useSyncExternalStore(subscribe, read, server);
  const attempt = useMemo(() => {
    if (data) {
      try {
        const value = JSON.parse(data) as Attempt;
        if (Array.isArray(value.answers) && value.answers.length === 65 && value.answers.every(a => typeof a === "string")
          && typeof value.essay === "string" && Array.isArray(value.rubric) && value.rubric.length === 4
          && (!value.report || value.report.marks?.length === 65)) return value;
      } catch { /* A damaged browser record must not block the paper. */ }
    }
    return blank();
  }, [data]);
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
    ? `客观题 ${attempt.report.score} / 90 · 作文待评` : done ? `继续答题 · 已答 ${done} / 66` : "开始答题"}</strong>;
}
