"use client";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { examRevision, finalSet, gradesByBlank, itemCount, orderedPaperNumbers, writtenCount, type Assessment } from "@/lib/english-finals";

export type Attempt = {
  answers: string[]; essay: string; report: Assessment | null; rubric: string[]; attemptId?: string;
};
export function blank(count = itemCount): Attempt {
  return { answers: Array(count).fill(""), essay: "", report: null, rubric: ["", "", "", ""] };
}
export function score(attempt: Attempt, number: number) {
  if (!attempt.report) return null;
  if (number > 10) return attempt.report.score;
  if (attempt.rubric.includes("")) return null;
  return attempt.rubric.reduce((sum, n) => sum + Number(n), attempt.report.score);
}
const temporary = new Map<string, string>();
const event = "english-exam-progress";
export const scoreChanged = "english-final-score-synced";
const subscribe = (update: () => void) => {
  window.addEventListener(event, update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener(event, update);
    window.removeEventListener("storage", update);
  };
};
const server = () => null;
const recordKey = (profile: string, number: number, revision = examRevision) =>
  `english:finals:2026:v${revision}:${profile}:${number}`;
function raw(key: string) {
  if (temporary.has(key)) return temporary.get(key)!;
  try { return localStorage.getItem(key) ?? ""; } catch { return ""; }
}
function parseAttempt(data: string | null, count: number): Attempt | null {
  if (!data) return null;
  try {
    const value = JSON.parse(data) as Attempt;
    if (Array.isArray(value.answers) && value.answers.length === count && value.answers.every(a => typeof a === "string")
      && typeof value.essay === "string" && Array.isArray(value.rubric) && value.rubric.length === 4
      && value.rubric.every(v => typeof v === "string")
      && (!value.report || (Number.isFinite(value.report.score) && value.report.marks?.length === count))) return value;
  } catch { /* Ignore malformed local records. */ }
  return null;
}
function useStoredAttempt(key: string, count: number) {
  const read = useCallback(() => raw(key), [key]);
  const data = useSyncExternalStore(subscribe, read, server);
  const attempt = useMemo(() => parseAttempt(data, count) ?? blank(count), [data, count]);
  return { data, attempt };
}
function saveAttempt(key: string, value: Attempt) {
  const encoded = JSON.stringify(value);
  try {
    localStorage.setItem(key, encoded);
    temporary.delete(key);
  } catch {
    temporary.set(key, encoded);
  }
  window.dispatchEvent(new Event(event));
}
export function useAttempt(profile: string, number: number) {
  const key = recordKey(profile, number);
  const { data, attempt } = useStoredAttempt(key, number > 10 ? writtenCount : itemCount);
  return { attempt, save: (value: Attempt) => saveAttempt(key, value), ready: data !== null, temporary: data !== null && temporary.has(key) };
}
export function needsRegrade(number: number, report: Assessment | null) {
  return gradesByBlank(number) && !!report && !report.perBlank;
}
// Store only verified marks in the learning profile. The essay and full report stay on the device.
const syncing = new Map<string, Promise<void>>();
export function markScoreSynced(profile: string, number: number, attempt: Attempt) {
  if (!attempt.report) return;
  const key = recordKey(profile, number) + ":score:" + (attempt.attemptId ?? "legacy");
  const mark = JSON.stringify([attempt.report.score, ...attempt.rubric]);
  try { localStorage.setItem(key, mark); temporary.delete(key); } catch { temporary.set(key, mark); }
  window.dispatchEvent(new Event(scoreChanged));
}
export function syncResult(profile: string, number: number, attempt: Attempt): Promise<void> {
  if (!attempt.report) return Promise.resolve();
  const id = attempt.attemptId ?? "legacy";
  const record = recordKey(profile, number);
  const key = record + ":score:" + id;
  const regrade = needsRegrade(number, attempt.report);
  const original = regrade ? raw(record) : "";
  const mark = JSON.stringify([attempt.report.score, ...attempt.rubric]);
  const inFlight = syncing.get(key);
  if (regrade) {
    // A directory refresh can queue the same copy twice. Never resurrect a
    // report after a retake or post an older snapshot over a newer one.
    if (!original || JSON.stringify(parseAttempt(original, writtenCount)) !== JSON.stringify(attempt)) return Promise.resolve();
    if (inFlight) return inFlight;
  } else if (raw(key) === mark) return Promise.resolve();
  if (inFlight) return inFlight.catch(() => {}).then(() => {
    const current = parseAttempt(raw(recordKey(profile, number)), number > 10 ? writtenCount : itemCount);
    if (!current?.report || (current.attemptId ?? "legacy") !== id || JSON.stringify([current.report.score, ...current.rubric]) !== mark) return;
    return syncResult(profile, number, current);
  });
  const write = async () => {
    const response = await fetch("/api/english/final-exams/" + number, {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile, revision: examRevision, attemptId: id, answers: attempt.answers, rubric: attempt.rubric,
        ...(regrade && { regrade: true, previousScore: attempt.report?.score }) }),
      signal: AbortSignal.timeout(18000),
    });
    if (!response.ok) throw new Error("成绩尚未同步");
    const { score, report } = await response.json();
    if (!score || score.paper !== number || score.attemptId !== id) throw new Error("成绩尚未同步");
    if (regrade) {
      if (!report?.perBlank || report.marks?.length !== attempt.answers.length || report.score !== score.objective)
        throw new Error("未收到逐空评分");
      if (raw(record) !== original) return;
      const updated = { ...attempt, report };
      markScoreSynced(profile, number, updated);
      saveAttempt(record, updated);
    } else {
      markScoreSynced(profile, number, attempt);
    }
  };
  const pending = write().finally(() => syncing.delete(key));
  syncing.set(key, pending);
  return pending;
}
export const answerComplete = (answer: string, source: boolean) =>
  source ? answer.split(" | ").every(part => part.trim()) : !!answer.trim();

// Only the submitting browser has the original answers. Recheck its completed
// papers on any signed-in visit, including when the student opens another subject.
export function SavedFinalRegrader({ profile }: { profile: string }) {
  useEffect(() => {
    let active = true;
    async function refresh() {
      for (const number of orderedPaperNumbers) {
        if (!active) return;
        if (!gradesByBlank(number)) continue;
        const attempt = parseAttempt(raw(recordKey(profile, number)), writtenCount);
        if (!attempt || !needsRegrade(number, attempt.report)) continue;
        try { await syncResult(profile, number, attempt); } catch { if (!navigator.onLine) return; }
      }
    }
    void refresh();
    window.addEventListener("online", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      active = false;
      window.removeEventListener("online", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [profile]);
  return null;
}

export type LocalPaper = { started: boolean; answered: number; objective?: number; total: number | null; attemptId?: string; oldScore?: string; synced?: boolean };
export function useDirectoryRecords(profile: string | null) {
  const [local, setLocal] = useState<Record<number, LocalPaper>>({});
  useEffect(() => {
    if (!profile) return;
    const profileId = profile;
    let alive = true;
    function refresh(alsoSync = true) {
      const next: Record<number, LocalPaper> = {};
      const pending: [number, Attempt][] = [];
      for (const n of orderedPaperNumbers) {
        const count = n > 10 ? writtenCount : itemCount;
        const current = parseAttempt(raw(recordKey(profileId, n)), count);
        const source = finalSet(n) === "source";
        const answered = current ? current.answers.filter(a => answerComplete(a, source)).length + Number(n <= 10 && !!current.essay.trim()) : 0;
        const started = answered > 0 || !!current?.answers.some(a => a.trim());
        const row: LocalPaper = { started, answered, total: null };
        if (current?.report) {
          row.objective = current.report.score; row.total = score(current, n); row.attemptId = current.attemptId ?? "legacy";
          row.synced = !needsRegrade(n, current.report) &&
            raw(recordKey(profileId, n) + ":score:" + row.attemptId) === JSON.stringify([current.report.score, ...current.rubric]);
          if (!row.synced) pending.push([n, current]);
        }
        for (const revision of (n <= 10 ? [2, 1] : source ? [] : [2])) {
          const previous = parseAttempt(raw(recordKey(profileId, n, revision)), revision === 1 ? 65 : count);
          if (!previous?.report) continue;
          const total = score(previous, n);
          row.oldScore = total === null ? `客观题 ${previous.report.score}/90` : `${total} 分`;
          break;
        }
        if (started || current?.report || row.oldScore) next[n] = row;
      }
      setLocal(next);
      // Older versions stored completed results only in this browser. Import
      // just those reports, in order, without ever uploading a draft or essay.
      if (!alsoSync || !pending.length) return;
      void (async () => {
        for (const [n, attempt] of pending) {
          if (!alive) break;
          try { await syncResult(profileId, n, attempt); } catch { if (!navigator.onLine) break; }
        }
      })();
    }
    queueMicrotask(() => { if (alive) refresh(); });
    const reload = () => refresh();
    const updated = () => refresh(false);
    const off = subscribe(reload);
    window.addEventListener(scoreChanged, updated);
    window.addEventListener("pageshow", reload);
    window.addEventListener("online", reload);
    return () => {
      alive = false; off();
      window.removeEventListener(scoreChanged, updated);
      window.removeEventListener("pageshow", reload);
      window.removeEventListener("online", reload);
    };
  }, [profile]);
  return local;
}

// Never score a previous edition against a new answer key, even if the lengths match.
type HistoryProps = { profile: string; number: number };
export function PreviousAttempt(props: HistoryProps) {
  if (finalSet(props.number) === "source") return null;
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
  const total = score(attempt, number);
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
