"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useEnglishKnowledgeSpeech } from "@/components/use-english-knowledge-speech";
import { answered, practiceGroup, resumeQuestion } from "@/lib/english-extension-round";
import { rememberEnglishUnit } from "@/lib/english-unit-selection";
import { extensionConfig } from "@/lib/extension-practice";
import { bankCurrentAnswers, bankLegacyAnswerEntries } from "@/lib/grade6-bank-input-schema";
import { useGrade6BankProgress } from "@/lib/grade6-bank-progress";
import { bankStats, type BankCollection, type BankFeedback, type BankQuestion } from "@/lib/grade6-bank-types";
import { finishPracticeRound } from "@/lib/practice-round";
import { ProgressStatus, type PracticeProgress } from "../progress";
import styles from "../practice.module.css";

type PracticeProps = { subjectId: string; collection: BankCollection; initial?: string };

export function EnglishPractice({ subjectId, collection, initial }: PracticeProps) {
  const config = extensionConfig(subjectId, "english");
  const state = useGrade6BankProgress(subjectId, config.apiBase, config.storageNamespace);
  const unit = (collection.chapter ?? 0) + 1;
  useEffect(() => { rememberEnglishUnit(subjectId, unit); }, [subjectId, unit]);
  function exit() {
    if (state.ready) void state.flush();
    finishPracticeRound();
  }
  return <main className={styles.page}>
    <nav className={styles.row} aria-label="练习导航">
      <Link className={styles.back} onClick={exit} href={config.backHref}>← 换个单元</Link>
      <Link className={styles.back} onClick={exit} prefetch={false}
        href={`/subjects/${subjectId}/english/six-knowledge/${unit}`}>看本单元图解 →</Link>
    </nav>
    <h1 lang="en">{collection.title}</h1>
    <ProgressStatus {...state} />
    {state.ready && <Round collection={collection} initial={initial} state={state} api={config.apiBase} />}
    <Link className={styles.back} href={`/subjects/${subjectId}`} onClick={exit}>结束练习，返回英语</Link>
  </main>;
}

function Round({ collection, initial, state, api }: Omit<PracticeProps, "subjectId"> & { state: PracticeProgress; api: string }) {
  const { progress } = state;
  const [current, setCurrent] = useState(() => initial ?? resumeQuestion(collection.questions, progress));
  const [kind, setKind] = useState("all");
  const [busy, setBusy] = useState(false);
  const questions = collection.questions.filter(q => kind === "all" || q.kind === kind);
  const { group, next, another } = practiceGroup(questions, current, progress.responses);
  const stats = bankStats(group.map(q => q.id), progress.responses);
  const done = group.every(q => answered(progress.responses[q.id]));
  function go(id: string) {
    void state.flush();
    setCurrent(id);
    window.scrollTo({ top: 0 });
  }
  function selectKind(value: string) {
    setKind(value);
    go(resumeQuestion(collection.questions.filter(q => value === "all" || q.kind === value), progress));
  }
  function onSubmitted() {
    if (group.every(q => answered(state.getResponse(q.id)))) finishPracticeRound();
  }
  return <>
    <div className={styles.row}>
      <select disabled={busy} aria-label="题目类型" value={kind} onChange={e => selectKind(e.target.value)}>
        <option value="all">全部题型</option>
        <option>选择题</option>
        <option>填空题</option>
      </select>
      <select disabled={busy} aria-label="跳转到题号" value={current} onChange={e => go(e.target.value)}>
        {questions.map(q => <option value={q.id} key={q.id}>
          第 {q.number} 题{answered(progress.responses[q.id]) ? " · 已答" : ""}
        </option>)}
      </select>
    </div>
    <nav aria-label="本组题目" className={styles.group}>
      {group.map((q, index) => {
        const response = progress.responses[q.id];
        const result = response?.outcome;
        const status = result === "correct" ? "答对" : result === "incorrect" ? "答错" : answered(response) ? "已答" : "未答";
        return <button key={q.id} disabled={busy} onClick={() => go(q.id)}
          aria-label={`本组第 ${index + 1} 题，${status}`} aria-current={current === q.id ? "step" : undefined} data-result={result}>
          {index + 1}{result === "correct" ? " ✓" : result === "incorrect" ? " ×" : ""}
        </button>;
      })}
    </nav>
    <Question key={current} id={current} api={api} state={state} busy={busy} setBusy={setBusy}
      onSubmitted={onSubmitted} onNext={next && (() => go(next.id))} />
    {done && <section className={styles.complete} aria-live="polite">
      <p>本组完成！答对 {stats.correct} / {group.length} 题</p>
      {another ? <button className={styles.primary} onClick={() => go(another.id)}>再练一组 →</button>
        : kind !== "all" && collection.questions.some(q => !answered(progress.responses[q.id]))
          ? <button className={styles.primary} onClick={() => selectKind("all")}>换种题型 →</button>
          : <p>这个单元全部练完了！</p>}
    </section>}
  </>;
}

function Question({ id, api, state, busy, setBusy, onSubmitted, onNext }: {
  id: string; api: string; state: PracticeProgress; busy: boolean; setBusy: (busy: boolean) => void;
  onSubmitted: () => void; onNext?: () => void;
}) {
  const [question, setQuestion] = useState<BankQuestion>();
  const [feedback, setFeedback] = useState<BankFeedback>();
  const [error, setError] = useState("");
  const { observeQuestion, feedback: readFeedback } = state;
  const response = state.progress.responses[id];
  const locked = answered(response);
  useEffect(() => {
    const controller = new AbortController();
    const url = new URL(window.location.href);
    url.searchParams.set("q", id);
    if (window.location.href !== url.href) window.history.replaceState(null, "", url);
    fetch(`${api}/questions/${encodeURIComponent(id)}`, { signal: controller.signal, cache: "no-store" })
      .then(async res => {
        const row = await res.json();
        if (!res.ok || row.id !== id) throw new Error(row.error || "题目加载失败");
        if (!controller.signal.aborted) { observeQuestion(row); setQuestion(row); }
      }).catch(() => { if (!controller.signal.aborted) setError("题目加载失败"); });
    return () => controller.abort();
  }, [api, id, observeQuestion]);

  useEffect(() => {
    if (!locked || feedback || busy) return;
    let active = true;
    readFeedback(id).then(data => { if (active) setFeedback(data); })
      .catch(() => { if (active) setError("解析读取失败"); });
    return () => { active = false; };
  }, [locked, feedback, busy, readFeedback, id]);

  if (!question) return error ? <Retry error={error} /> : <p role="status">正在准备这道题…</p>;
  const input = question.inputs[0];
  const value = bankCurrentAnswers(question, response?.answers).answer ?? "";
  const previous = {
    ...response?.previousSubmission?.answers,
    ...state.getLegacyAnswers(id),
    ...Object.fromEntries(bankLegacyAnswerEntries(question, response?.answers)),
  };
  function change(answer: string) {
    setError("");
    state.draft(id, { answer });
  }
  async function submit() {
    if (busy || locked || !value.trim()) return;
    setBusy(true);
    setError("");
    try {
      setFeedback(await state.submit(id, { answer: value }));
      onSubmitted();
    } catch (e) {
      setError(e instanceof Error ? e.message : "提交失败，请重试。");
    } finally { setBusy(false); }
  }

  return <article className={styles.card}>
    <Prompt question={question} />
    {input.kind === "choice" ? <div role="group" aria-label={input.label} className="space-y-2">
      {input.choices?.map(choice => <button className={styles.choice} key={choice} aria-label={choice}
        disabled={busy || locked} aria-pressed={value === choice} onClick={() => change(choice)}>
        <b>{choice.charAt(0)}</b> <span lang="en">{choice.replace(/^[A-D]\.\s*/, "")}</span>
      </button>)}
    </div> : <input type="text" placeholder="写下答案" value={value} onChange={e => change(e.target.value)}
      aria-label={input.label} disabled={busy || locked} spellCheck={false} autoComplete="off" autoCapitalize="none" />}
    {Object.keys(previous).length > 0 && <details className={styles.records}>
      <summary>原作答记录</summary><p>{Object.values(previous).join(" ")}</p>
    </details>}
    {error && (locked ? <Retry error={error} /> : <p role="alert" className="py-3 text-red-800">{error}</p>)}
    {locked && feedback && <Feedback feedback={feedback} />}
    <footer className={styles.row}>
      {!locked && onNext && <button className={styles.back} disabled={busy} onClick={onNext}>先跳过</button>}
      <button className={locked ? styles.back : styles.primary} disabled={busy || locked || !value.trim()} onClick={submit}>
        {busy ? "提交中…" : locked ? "已提交 · 已锁定" : "提交答案"}
      </button>
      {locked && onNext && <button className={styles.primary} disabled={busy} onClick={onNext}>下一题 →</button>}
    </footer>
    {!locked && <p className="mt-2 text-right text-sm text-stone-500">每题只能提交一次</p>}
  </article>;
}

function Retry({ error }: { error: string }) {
  return <p role="alert" className="py-3 text-red-800">{error} <button className="underline" onClick={() => window.location.reload()}>重新加载</button></p>;
}

function Prompt({ question }: { question: BankQuestion }) {
  const speech = useEnglishKnowledgeSpeech(question.id);
  // Keep bilingual task instructions visible. Only the optional trailing glossary folds away.
  const gloss = question.prompt.match(/\s+（[A-Za-z][^（）]*：[^（）]*）$/u)?.[0] ?? "";
  const prompt = question.prompt.slice(0, question.prompt.length - gloss.length);
  const [english] = prompt.split(/\s+(?=[\u3400-\u9fff])/u, 1);
  const instruction = prompt.slice(english.length).trimStart();
  const boundary = english.search(/(?<=[.!?”"]) (?=(?:Which|How|Why|What|Who|Where|When|Choose|Complete|Fill|Write|Find|Rewrite|Replace|Correct)\b)/);
  const stem = boundary < 0 ? english : english.slice(boundary + 1);
  const englishOnly = !/\p{Script=Han}/u.test(english);
  const playing = speech.status === "playing" || speech.status === "loading";
  return <>
    <div className={styles.row}>
      <h2>{question.kind === "选择题" ? "选一选" : "填一填"}</h2>
      {speech.supported && englishOnly && <button className={styles.listen} aria-pressed={playing}
        onClick={() => playing ? speech.stop() : speech.play([{ id: question.id, text: english.replace(/_{2,}/g, " blank ") }])}>
        {playing ? "■ 停止" : "▶ 听题目"}
      </button>}
    </div>
    {speech.error && <p role="status">{speech.error}</p>}
    {boundary > 0 && <p className={styles.context} lang={englishOnly ? "en" : undefined}>{english.slice(0, boundary)}</p>}
    <p className={styles.prompt} lang={englishOnly ? "en" : undefined}>{stem.split(/(_{2,})/).map((part, i) =>
      part.startsWith("__") ? <mark key={i}>{part}</mark> : part)}</p>
    {instruction && <p className={styles.instruction}>{instruction}</p>}
    {gloss && <details className={styles.records}><summary>看看词义</summary>{gloss}</details>}
  </>;
}

function Feedback({ feedback }: { feedback: BankFeedback }) {
  const solution = feedback.detailedSolution;
  // The short-choice edition prefixes its rationale with the selected answer.
  // Avoid repeating the same answer immediately below the correction.
  const repeated = feedback.outcome === "incorrect" && feedback.answerText.startsWith("正确选项：")
    ? `本题选择 ${feedback.answerText.slice("正确选项：".length)}。\n\n` : "";
  const steps = solution?.steps.filter(step => step.content !== feedback.answerText)
    .map(({ content }) => repeated && content.startsWith(repeated) ? content.slice(repeated.length) : content);
  return <section className={styles.feedback} data-result={feedback.outcome} role="status">
    <h3>{feedback.outcome === "correct" ? "回答正确" : feedback.outcome === "incorrect" ? "再看一眼正确答案" : "答案待核对"}</h3>
    {feedback.outcome !== "correct" && <p>{feedback.answerText}</p>}
    {!!steps?.length && <details>
      <summary>为什么？看解析</summary>
      {steps.map((text, i) => <p key={i}>{text}</p>)}
    </details>}
  </section>;
}
