"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  bands,
  focusTitle,
  dayOf,
  percent,
  sequence,
  stats,
  type Entry,
  type Book,
  type Corrections,
  type Lesson,
} from "@/lib/english-focus";
import s from "../focus.module.css";

type Props = {
  subject: string;
  code: string;
  profile: string;
  lesson: Lesson;
  initialBook: Book;
  initialKeys: Corrections;
  day: number;
  start: number;
  mode?: string;
  fromExam: boolean;
};
type Run = { label: string; ids: number[] };
type Timer = { ids: number[]; versions: number[]; end: number; responses: Record<number, string> };
type Drafts = { notes: Record<number, string>; timer?: Timer };
const noop = () => () => {};
const timestamp = () => Date.now();
const clock = (seconds: number) => Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");

function readDraft(key: string): Drafts {
  try {
    const draft = JSON.parse(localStorage.getItem(key) ?? "{}");
    if (
      draft?.notes &&
      typeof draft.notes === "object" &&
      (!draft.timer ||
        (Number.isFinite(draft.timer.end) &&
          Array.isArray(draft.timer.ids) &&
          draft.timer.ids.length &&
          draft.timer.ids.every((i: number) => Number.isInteger(i) && i > 20 && i <= 30) &&
          Array.isArray(draft.timer.versions) &&
          draft.timer.responses))
    )
      return draft;
  } catch {
    /* Storage can be disabled. */
  }
  return { notes: {} };
}

export function Practice(p: Props) {
  // Resume local text only after hydration. The server is authoritative for all marks.
  const ready = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  return ready ? (
    <Desk {...p} />
  ) : (
    <main className={s.page} data-focus-start={p.code}>
      正在打开{focusTitle(p.code)}…
    </main>
  );
}
function Desk({ subject, code, profile, lesson, initialBook, initialKeys, day, start, mode, fromExam }: Props) {
  const base = "/subjects/" + subject + "/english";
  const storage = "english:focus:draft:v1:" + profile + ":" + code;
  const [book, setBook] = useState(initialBook);
  const [keys, setKeys] = useState(initialKeys);
  const [today, setToday] = useState(day);
  const summary = stats(book, today);
  const [draft, setDraft] = useState<Drafts>(() => {
    const saved = readDraft(storage);
    const t = saved.timer;
    if (t && t.ids.some((id, i) => (book[id]?.count ?? 0) !== t.versions[i])) return { notes: saved.notes };
    return saved;
  });
  const { timer } = draft;
  const [run, setRun] = useState<Run>(() => {
    if (timer) return { ids: timer.ids, label: "限时通关" };
    if (mode === "due" && summary.due.length) return { ids: summary.due, label: "到期复习" };
    if (mode === "pending" && summary.pending.length) return { ids: summary.pending, label: "待自评" };
    if (mode === "wrong" && summary.mistakes.length) return { ids: summary.mistakes, label: "错题重练" };
    const section = start
      ? Math.floor((start - 1) / 10)
      : Math.max(
          0,
          summary.groups.findIndex((g) => g.done < 10),
        );
    return { label: bands[section], ids: sequence(section) };
  });
  const [id, setId] = useState(() =>
    !timer && start && run.ids.includes(start)
      ? start
      : (((timer && timer.ids.find((i) => !timer.responses[i]?.trim())) ||
          run.ids.find((i) => book[i]?.last.right === null || !!draft.notes[i] || !book[i])) ??
        run.ids[0]),
  );
  const [retry, setRetry] = useState(
    () => !timer && (run.label === "到期复习" || run.label === "错题重练" || !!draft.notes[id]),
  );
  const [checks, setChecks] = useState<boolean[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [storageError, setStorageError] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [testIds, setTestIds] = useState<number[]>([]);
  const [audioError, setAudioError] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);
  const solution = useRef<HTMLDivElement>(null);
  const [readyToFinish, setReadyToFinish] = useState(false);
  const timing = !!timer;
  useEffect(() => {
    const interval = setInterval(
      () => {
        setNow(Date.now());
        setToday(dayOf(Date.now()));
      },
      timing ? 500 : 60000,
    );
    return () => clearInterval(interval);
  }, [timing]);
  const remaining = timer ? Math.max(0, Math.ceil((timer.end - now) / 1000)) : 0;
  const expired = timer && remaining === 0;
  const q = lesson.items[id - 1];
  const record = book[id];
  const key = keys[id];
  const show = !!record && !timer && (!retry || record.last.right === null);
  const input = timer ? (timer.responses[id] ?? "") : (draft.notes[id] ?? "");
  const index = run.ids.indexOf(id);
  const pending = show && record.last.right === null;
  const muted = busy || !!expired;
  const timedIds =
    code === "t15" || code === "t14"
      ? [id >= 21 ? id : (sequence(2).find((i) => !book[i]) ?? 21)]
      : sequence(2);
  const minutes =
    code === "t15" ? 15 : code === "t14" ? 7 : ["t10", "t11", "t12", "t13", "t16"].includes(code) ? 15 : 10;
  function persist(next: Drafts) {
    setDraft(next);
    try {
      localStorage.setItem(storage, JSON.stringify(next));
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }
  function change(value: string) {
    if (timer && timer.end <= timestamp()) return;
    persist(
      timer
        ? { ...draft, timer: { ...timer, responses: { ...timer.responses, [id]: value } } }
        : { ...draft, notes: { ...draft.notes, [id]: value } },
    );
    setReadyToFinish(false);
  }
  function open(next: number, list = run, redo = false) {
    setError("");
    setRetry(redo || (!timer && !!draft.notes[next]));
    setChecks([]);
    setReadyToFinish(false);
    setAudioError(false);
    setRun(list);
    setId(next);
    requestAnimationFrame(() => sectionRef.current?.scrollIntoView({ block: "start" }));
  }
  function choose(label: string, ids: number[], redo = false) {
    if (!ids.length) return;
    const next = ids.find((i) => !book[i] || book[i].last.right === null) ?? ids[0];
    open(next, { label, ids }, redo);
  }
  function similar() {
    const others = lesson.items.map((_, i) => i + 1).filter((i) => i !== id && book[i]?.last.right !== null);
    const next = others.sort((a, b) => {
      const weight = (i: number) =>
        Number(!book[i]) * 8 +
        Number(key.similar?.includes(i)) * 4 +
        Number(Math.floor((i - 1) / 10) === Math.floor((id - 1) / 10)) * 2 +
        Number(book[i]?.last.right === false);
      return weight(b) - weight(a) || ((a - id + 30) % 30) - ((b - id + 30) % 30);
    })[0];
    if (next) {
      const band = Math.floor((next - 1) / 10);
      setTestIds([]);
      open(next, { label: bands[band], ids: sequence(band) }, true);
    }
  }
  function begin() {
    if (
      !window.confirm(
        `通关使用综合拔高第 ${timedIds[0]}${timedIds.length > 1 ? "–" + timedIds.at(-1) : ""} 题，共 ${minutes} 分钟。到时停止作答，交卷后统一查看解析。现在开始吗？`,
      )
    )
      return;
    const t = timestamp();
    setNow(t);
    setTestIds([]);
    persist({
      notes: draft.notes,
      timer: {
        ids: timedIds,
        end: t + minutes * 60000,
        versions: timedIds.map((i) => book[i]?.count ?? 0),
        responses: {},
      },
    });
    open(timedIds[0], { ids: timedIds, label: "限时通关" });
  }
  async function submit() {
    if (busy || (!timer && !pending && !input.trim())) return;
    if (timer && !readyToFinish) {
      setReadyToFinish(true);
      return;
    }
    const entries: Entry[] = timer
      ? timer.ids.map((n, j) => ({ id: n, version: timer.versions[j], input: timer.responses[n] ?? "" }))
      : [
          {
            id,
            version: record?.count ?? 0,
            input: pending ? record.last.input : input,
            ...(pending ? { checks: key.rubric!.map((_, i) => !!checks[i]) } : {}),
          },
        ];
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/english/focus/" + code, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(22000),
        body: JSON.stringify({ entries, profile, test: !!timer }),
      });
      const data = await res.json();
      if (!res.ok || !data.book) {
        setError(data.error || "保存失败，请重试。");
        return;
      }
      setBook(data.book);
      setKeys(data.keys);
      setRetry(false);
      setChecks([]);
      setReadyToFinish(false);
      const notes = { ...draft.notes };
      for (const e of entries) delete notes[e.id];
      persist({ notes });
      if (timer) {
        setTestIds(timer.ids);
        setId(timer.ids.find((n) => data.book[n].last.right !== true) ?? timer.ids[0]);
        setRun({ label: "通关回顾", ids: timer.ids });
        setAudioError(false);
      }
      requestAnimationFrame(() =>
        (timer ? sectionRef.current : solution.current)?.scrollIntoView({ block: "nearest" }),
      );
    } catch {
      setError("网络暂时不可用，答案仍在本页。请重试，或刷新查看是否已保存。");
    } finally {
      setBusy(false);
    }
  }
  const reviewStart = run.label === "到期复习" || run.label === "错题重练";
  const marks = testIds.map((i) => book[i]?.last.right);
  const next = run.ids[index + 1];
  return (
    <main className={s.page} data-focus={code}>
      <nav className={s.back}>
        <Link href={base + "/focus?tab=" + (mode ? "review" : code[0])}>← 专项突破</Link>
        <Link href={base + "/term-review"}>全册总复习 →</Link>
      </nav>
      <header className={s.moduleHead}>
        <b>
          {code[0] === "t" ? "题型" : "知识点"}专项　{code.slice(1)} / {code[0] === "t" ? "16" : "32"}
        </b>
        <h1>{focusTitle(code)}</h1>
        <div className={s.summary}>
          <span>已评 {summary.done}/30</span>
          <span>首次正确率 {percent(summary.first, summary.firstCount)}</span>
          <span>当前正确率 {percent(summary.correct, summary.done)}</span>
          {summary.mastered && <b>已掌握</b>}
          {summary.weak && <b>建议重点练习</b>}
        </div>
        {fromExam && !timer && (
          <p className={s.note}>
            {start ? "已定位到模拟卷同一考点的练习。" : "从模拟卷进入，练习同类题的解题方法。"}
          </p>
        )}
      </header>
      {!timer && (
        <>
          <details className={s.guide} open={!summary.done && !mode && !summary.pending.length}>
            <summary>考前精讲 · 方法和易错点</summary>
            <ol>
              {lesson.guide.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ol>
            <p>{lesson.example}</p>
          </details>
          <div className={s.tabs} role="group" aria-label="分级练习">
            {bands.map((b, i) => (
              <button
                key={b}
                disabled={busy}
                aria-pressed={run.label === b}
                onClick={() => {
                  setTestIds([]);
                  choose(b, sequence(i));
                }}
              >
                {b}
                <small>已评 {summary.groups[i].done}/10</small>
              </button>
            ))}
          </div>
          <div className={s.actions}>
            <button disabled={busy || timedIds.some((i) => book[i]?.last.right === null)} onClick={begin}>
              限时通关 · {minutes} 分钟
            </button>
            <button
              disabled={busy || !summary.mistakes.length}
              onClick={() => {
                setTestIds([]);
                choose("错题重练", summary.mistakes, true);
              }}
            >
              错题重练 {summary.mistakes.length}
            </button>
            <button
              disabled={busy || !summary.due.length}
              onClick={() => {
                setTestIds([]);
                choose("到期复习", summary.due, true);
              }}
            >
              到期复习 {summary.due.length}
            </button>
            {!!summary.missed.length && (
              <button
                disabled={busy}
                onClick={() => {
                  setTestIds([]);
                  choose("错题本", summary.missed);
                }}
              >
                错题本 {summary.missed.length}
              </button>
            )}
            {!!summary.pending.length && (
              <button
                disabled={busy}
                onClick={() => {
                  setTestIds([]);
                  choose("待自评", summary.pending);
                }}
              >
                待自评 {summary.pending.length}
              </button>
            )}
          </div>
        </>
      )}
      <section ref={sectionRef} className={s.workspace}>
        <div className={s.toolbar}>
          <b>
            {run.label}　{index + 1}/{run.ids.length}
          </b>
          {timer ? (
            <strong role="timer">{expired ? "时间到，请交卷" : "剩余 " + clock(remaining)}</strong>
          ) : (
            <span>第 {id} 题</span>
          )}
        </div>
        {!!testIds.length && (
          <div className={s.note} role="status">
            本次通关答对 {marks.filter(Boolean).length}/{marks.length} 题
            {marks.includes(null)
              ? " · 请逐题完成自评"
              : marks.every(Boolean)
                ? " · 全部通过！"
                : " · 点题号看解析"}
          </div>
        )}
        <nav className={s.numbers} aria-label="选择题号">
          {run.ids.map((i) => (
            <button
              key={i}
              disabled={busy}
              aria-current={i === id ? "step" : undefined}
              data-state={
                timer ? (timer.responses[i]?.trim() ? "saved" : "") : book[i] ? String(book[i].last.right) : ""
              }
              aria-label={
                `第 ${i} 题` +
                (timer
                  ? timer.responses[i]?.trim()
                    ? " 已填"
                    : ""
                  : !book[i]
                    ? " 未练"
                    : book[i].last.right === null
                      ? " 待自评"
                      : book[i].last.right
                        ? " 已答对"
                        : " 待订正")
              }
              onClick={() =>
                open(
                  i,
                  run,
                  reviewStart && (run.label === "到期复习" ? summary.due : summary.mistakes).includes(i),
                )
              }
            >
              {i}
            </button>
          ))}
        </nav>
        <article key={id} className={s.question} data-focus-question={id}>
          {q.images?.map((src, i) => (
            <figure key={src}>
              <Image
                src={src}
                width={880}
                height={560}
                unoptimized
                alt={q.images!.length > 1 ? `第 ${i + 1} 幅情境图` : "写话情境图"}
              />
            </figure>
          ))}
          {q.passage && (
            <div className={s.passage} lang="en">
              {q.passage}
            </div>
          )}
          {q.media && (
            <div className={s.audio}>
              <b>
                {q.pictures
                  ? "听对话，选出相符的图"
                  : code === "t16"
                    ? "先听录音，再作答"
                    : "听一听 · 英式发音"}
              </b>
              <audio
                preload="metadata"
                controls
                src={q.media}
                aria-label="本题录音"
                onError={() => setAudioError(true)}
                onPlaying={() => setAudioError(false)}
              />
              {audioError && (
                <a href={q.media} download>
                  播放失败，下载本题录音
                </a>
              )}
            </div>
          )}
          <h2 id="question">{q.stem}</h2>
          {q.options ? (
            <div className={s.options} data-images={!!q.pictures} role="radiogroup" aria-labelledby="question">
              {q.options.map((a, i) => (
                <label
                  key={a}
                  data-picked={(show ? record.last.input : input) === a}
                  data-solution={show && key.answers.includes(a)}
                >
                  <input
                    type="radio"
                    name="answer"
                    checked={(show ? record.last.input : input) === a}
                    disabled={show || muted}
                    onChange={() => change(a)}
                  />
                  <b>{String.fromCharCode(65 + i)}</b>
                  {q.pictures ? (
                    <Image
                      src={"data:image/svg+xml;charset=utf-8," + encodeURIComponent(q.pictures[i])}
                      width={110}
                      height={66}
                      unoptimized
                      loading="eager"
                      alt={a}
                    />
                  ) : (
                    <span>{a}</span>
                  )}
                </label>
              ))}
            </div>
          ) : show ? (
            <div className={s.mine}>我的作答　{record.last.input || "未作答"}</div>
          ) : (
            <>
              <textarea
                value={input}
                className={s.response}
                rows={q.writing ? (code === "t15" ? 9 : 5) : 2}
                aria-labelledby="question"
                placeholder={q.writing ? "写下你的英文短文，提交后可看范文并自评" : "在这里写答案"}
                autoCorrect="off"
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                maxLength={q.writing ? 3000 : 420}
                disabled={muted}
                onChange={(e) => change(e.target.value)}
              />
              {q.writing && (
                <small>
                  已写 {input.match(/[a-z]+(?:['’-][a-z]+)*/gi)?.length ?? 0} 个英文单词 · 提交后对照范文自评
                </small>
              )}
            </>
          )}
          {storageError && <p role="alert">浏览器未能保留草稿，请在离开前提交。</p>}
          {error && <p role="alert">{error}</p>}
          {timer ? (
            <>
              {readyToFinish && (
                <p className={s.note}>
                  已答 {timer.ids.filter((i) => timer.responses[i]?.trim()).length}/{timer.ids.length}{" "}
                  题。未作答计入错题，交卷后显示解析。
                </p>
              )}
              <div className={s.actions}>
                {index > 0 && (
                  <button disabled={busy} onClick={() => open(run.ids[index - 1])}>
                    上一题
                  </button>
                )}
                {next && (
                  <button disabled={busy} onClick={() => open(next)}>
                    下一题 →
                  </button>
                )}
                <button className={s.primary} onClick={submit} disabled={busy}>
                  {busy ? "保存中…" : readyToFinish ? "确认交卷" : "提交通关卷"}
                </button>
              </div>
            </>
          ) : !show ? (
            <div className={s.actions}>
              <button className={s.primary} disabled={!input.trim() || busy} onClick={submit}>
                {busy ? "正在保存…" : q.writing ? "提交并看范文" : "提交答案"}
              </button>
              {record && (
                <button
                  disabled={busy}
                  onClick={() => {
                    change("");
                    setRetry(false);
                  }}
                >
                  返回上次解析
                </button>
              )}
            </div>
          ) : (
            <div className={s.solution} ref={solution} data-mark={String(record.last.right)}>
              <h3>
                {pending ? "对照范文，逐项自评" : record.last.right ? "答对了" : "还可以再练一次"}
                {!pending && q.writing && " · 自评"}
              </h3>
              {key.audio && (
                <p>
                  <b>录音原文　</b>
                  {key.audio}
                </p>
              )}
              <p>
                <b>{q.writing ? "参考范文" : "参考答案"}　</b>
                {q.options && String.fromCharCode(65 + q.options.indexOf(key.answers[0])) + ". "}
                {key.answers.join(" / ")}
              </p>
              <p>{key.why}</p>
              {key.rubric && (
                <>
                  <p>符合的项目打勾，全部符合计为掌握本题。其他合理表达也可以。</p>
                  {key.rubric.map((line, i) => (
                    <label key={line}>
                      <input
                        type="checkbox"
                        checked={pending ? !!checks[i] : !!record.last.checks?.[i]}
                        disabled={!pending || busy}
                        onChange={(e) => {
                          const copy = [...checks];
                          copy[i] = e.target.checked;
                          setChecks(copy);
                        }}
                      />{" "}
                      {line}
                    </label>
                  ))}
                  {pending && (
                    <button className={s.primary} disabled={busy} onClick={submit}>
                      保存自评 · {checks.filter(Boolean).length}/{key.rubric.length}
                    </button>
                  )}
                </>
              )}
              <Link
                href={base + "/term-review/" + key.ref[0] + "?point=" + Number(key.ref.slice(2))}
                prefetch={false}
              >
                回看知识点 U{key.ref} →
              </Link>
              <small>
                已练 {record.count} 次
                {record.due ? "　下次复习 " + new Date(record.due * 86400000).toISOString().slice(0, 10) : ""}
              </small>
              {record.count > 1 && (
                <details>
                  <summary>首次作答 · {record.first.right ? "正确" : "待改进"}</summary>
                  <p>{record.first.input || "未作答"}</p>
                </details>
              )}
              {!pending && (
                <div className={s.actions}>
                  {next ? (
                    <button
                      className={s.primary}
                      onClick={() =>
                        open(
                          next,
                          run,
                          reviewStart &&
                            (run.label === "到期复习" ? summary.due : summary.mistakes).includes(next),
                        )
                      }
                    >
                      下一题 →
                    </button>
                  ) : (
                    <Link className={s.primary} href={base + "/focus?tab=" + code[0]}>
                      回到专项目录
                    </Link>
                  )}
                  <button
                    onClick={() => {
                      setTestIds([]);
                      open(id, run, true);
                    }}
                  >
                    再做本题
                  </button>
                  <button onClick={similar} disabled={summary.pending.length >= 29}>
                    再练同类
                  </button>
                </div>
              )}
            </div>
          )}
        </article>
      </section>
      <p className={s.note}>
        提交后按学习档案保存。首次答案保留，正确率按已评题计算。错题次日再练，答对后隔两天复测。未提交的草稿只存在当前浏览器。
      </p>
    </main>
  );
}
