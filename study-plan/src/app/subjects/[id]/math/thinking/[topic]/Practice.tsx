"use client";

import { useState, useRef, useEffect } from "react";
import {
  statusText,
  levels,
  levelAt,
  letters,
  needsWork,
  type Attempt,
  type Check,
  type History,
  type Prompt,
} from "@/lib/math-thinking";
import { getDay, getLesson, phase, type Lesson } from "@/lib/math-week";
import { Pace } from "../../week/Pace";
import s from "../thinking.module.css";

function Diagram({ svg, label }: { svg: string; label: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  // Authored SVGs from the server bank only. No input or submitted text enters the SVG.
  return (
    <div className={s.diagram}>
      <button type="button" onClick={() => dialog.current?.showModal()} aria-label={"放大" + label}>
        <span dangerouslySetInnerHTML={{ __html: svg }} />
        <small>放大{label} ↗</small>
      </button>
      <dialog ref={dialog} aria-label={label}>
        <header>
          <small>↔ 左右滑动看全图</small>
          <button type="button" onClick={() => dialog.current?.close()}>
            关闭大图 ×
          </button>
        </header>
        <div>
          <div dangerouslySetInnerHTML={{ __html: svg }} />
        </div>
      </dialog>
    </div>
  );
}

function display(field: Prompt["fields"][number], v: string) {
  return field.options
    ? v
        .split(",")
        .map((a) => a + "．" + field.options?.[letters.indexOf(a)])
        .join("、")
    : v + (field.unit ?? "");
}

type Props = {
  student: string;
  topic: Lesson;
  initial: History;
  prompts: Prompt[];
  directory: string;
  start: number;
};
type Draft = { revision: number; values: string[] };
export default function Practice({ student, topic, initial, prompts, directory, start }: Props) {
  const [records, setRecords] = useState(initial);
  const [index, setIndex] = useState(start);
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [ready, setReady] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);
  const [ticks, setTicks] = useState<boolean[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [list, setList] = useState(false);
  const [filter, setFilter] = useState(false);
  const feedback = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const lock = useRef(false);
  const prefix = "thinking-v1:" + student + ":" + topic + ":";
  const lesson = getLesson(topic)!;
  const day = getDay(topic);
  const level = (i: number) => (day ? (day.id === "day7" ? "独立复测" : phase(i)) : levels[levelAt(i)]);
  const p = prompts[index],
    prior = records[index];
  const draft = drafts[index];
  const record = draft ? undefined : prior;
  const values = draft?.values ?? record?.values ?? p.fields.map(() => "");
  const completed = Object.keys(records).length;
  const revision = prior?.revision ?? 0;
  const count = prompts.filter((_, i) => needsWork(records[i]?.outcome)).length;
  const canCheck =
    !!record?.mark.rubric?.length &&
    record.mark.rubric.every((_, i) => ticks[i]) &&
    !record.mark.checks.includes(false);
  const outcome = record?.outcome;

  useEffect(() => {
    const saved: Record<number, Draft> = {};
    let error = false;
    try {
      prompts.forEach((q, i) => {
        const raw = localStorage.getItem(prefix + i);
        if (!raw) return;
        const v = JSON.parse(raw) as Draft;
        if (
          v?.revision === (initial[i]?.revision ?? 0) &&
          Array.isArray(v.values) &&
          v.values.length === q.fields.length &&
          v.values.every((x) => typeof x === "string")
        )
          saved[i] = v;
      });
    } catch {
      error = true;
    }
    let live = true;
    queueMicrotask(() => {
      if (live) {
        setDrafts(saved);
        setStorageFailed(error);
        setReady(true);
      }
    });
    return () => {
      live = false;
    };
  }, [prefix, prompts, initial]);
  function stash(next?: string[]) {
    const copy = { ...drafts };
    if (next) copy[index] = { revision, values: next };
    else delete copy[index];
    setDrafts(copy);
    try {
      if (next) localStorage.setItem(prefix + index, JSON.stringify(copy[index]));
      else localStorage.removeItem(prefix + index);
    } catch {
      setStorageFailed(true);
    }
  }
  function edit(i: number, v: string) {
    if (lock.current || record) return;
    setError("");
    const next = values.slice();
    next[i] = v;
    stash(next);
  }
  function move(i: number) {
    if (lock.current || !prompts[i]) return;
    setList(false);
    setFilter(false);
    setError("");
    setTicks([]);
    setIndex(i);
    const url = new URL(window.location.href);
    url.searchParams.set("q", String(i + 1));
    window.history.replaceState(null, "", url);
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  async function send(self?: Check) {
    if (!ready || lock.current) return;
    if (!self && values.some((v) => !v.trim())) {
      setError("还有未完成的作答项，请逐项填写。");
      return;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/math/thinking", {
        method: self ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ track: topic, item: index, revision, ...(self ? { self } : { values }) }),
        signal: AbortSignal.timeout(18000),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body.error ?? "未能保存，请稍后重试。");
        return;
      }
      const row = body as Attempt;
      setRecords({ ...records, [index]: row });
      stash();
      setTicks([]);
      requestAnimationFrame(() => {
        feedback.current?.focus({ preventScroll: true });
        feedback.current?.scrollIntoView({ block: "start" });
      });
    } catch {
      setError("暂时未能保存。请检查网络或登录状态后重试。");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function retry() {
    stash(p.fields.map(() => ""));
    setTicks([]);
    setError("");
    setList(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  const next = prompts.findIndex((_, i) => !records[i]);
  const again = prompts.findIndex((_, i) => i !== index && needsWork(records[i]?.outcome));
  return (
    <main className={s.main}>
      <div className={s.topline}>
        <a className={s.back} href={directory}>
          ← {day ? "七天安排" : "全部专项"}
        </a>
        <span>
          已练 {completed} / {prompts.length} 题
        </span>
      </div>
      <header className={s.heading}>
        <h1 ref={heading} tabIndex={-1}>
          {lesson.title}
        </h1>
        <button
          className={s.outline}
          type="button"
          aria-expanded={list}
          onClick={() => {
            setList(!list);
            setFilter(false);
          }}
        >
          选题 {list ? "⌃" : "⌄"}
        </button>
      </header>
      <progress value={completed} max={prompts.length} aria-label="本组已练题数" />
      {day && <Pace day={day} index={index} storageKey={prefix + "timer"} />}
      {list && (
        <section className={s.picker} aria-label="选题">
          <div className={s.topline}>
            <strong>全部 {prompts.length} 题</strong>
            <label>
              <input type="checkbox" checked={filter} onChange={(e) => setFilter(e.target.checked)} />{" "}
              只看再练和待自评（{count}）
            </label>
          </div>
          {filter && !count && <p>暂时没有需要回看的题。</p>}
          {prompts.map((q, i) =>
            filter && !needsWork(records[i]?.outcome) ? null : (
              <button
                key={i}
                type="button"
                disabled={busy}
                aria-current={i === index ? "step" : undefined}
                onClick={() => move(i)}
              >
                <span>
                  {String(i + 1).padStart(2, "0")}　{q.title}
                </span>
                <small>{drafts[i] ? "草稿" : records[i] ? statusText[records[i].outcome] : level(i)}</small>
              </button>
            ),
          )}
        </section>
      )}
      <article className={s.sheet} key={index}>
        <div className={s.kicker}>
          第 {index + 1} 题　／　{prompts.length}　 ·　{level(index)}
        </div>
        <h2>{p.title}</h2>
        <p className={s.stem}>{p.stem}</p>
        {p.figure && <Diagram svg={p.figure} label="题图" />}
        {!record && topic !== "day7" && (
          <details className={s.hint}>
            <summary>看一点提示</summary>
            <p>{p.hint}</p>
          </details>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!record) void send();
          }}
        >
          {p.fields.map((f, i) => {
            const check = record?.mark.checks[i];
            const selected = values[i] ? values[i].split(",") : [];
            const multi = f.kind === "multi";
            const placeholder =
              f.kind === "point"
                ? "例如（2，3）"
                : f.kind === "simplestRatio"
                  ? "最简整数比"
                  : f.kind === "binary"
                    ? "填 0 或 1 组成的数"
                    : f.kind === "open"
                      ? "写下关键想法、算式或反例，提交后对照要点自评。"
                      : p.wholeNumbers
                        ? "填写整数"
                        : p.fields.length < 3
                          ? "可填整数、小数或分数"
                          : "填写数值";
            return (
              <fieldset key={i} disabled={!ready || busy || !!record} className={s.field}>
                <legend>
                  {p.fields.length > 1 && <b>（{i + 1}）</b>}
                  {f.label}
                  {multi && "（多选）"}
                  {check === true && <small> ✓ 符合</small>}
                  {check === false && <small className={s.wrong}> 再检查</small>}
                </legend>
                {f.options ? (
                  f.options.map((option, j) => {
                    const a = letters[j],
                      chosen = selected.includes(a);
                    return (
                      <label key={a} data-selected={chosen} className={s.option}>
                        <input
                          type={multi ? "checkbox" : "radio"}
                          name={"f" + i}
                          checked={chosen}
                          value={a}
                          onChange={() =>
                            edit(
                              i,
                              multi
                                ? (chosen ? selected.filter((c) => c !== a) : [...selected, a])
                                    .sort()
                                    .join(",")
                                : a,
                            )
                          }
                        />
                        <strong>{a}</strong>
                        <span>{option}</span>
                      </label>
                    );
                  })
                ) : record ? (
                  <div className={s.given}>{display(f, values[i])}</div>
                ) : f.kind === "open" ? (
                  <textarea
                    aria-label={f.label}
                    placeholder={placeholder}
                    rows={4}
                    maxLength={1000}
                    value={values[i]}
                    onChange={(e) => edit(i, e.target.value)}
                  />
                ) : (
                  <label className={s.input}>
                    <input
                      type="text"
                      autoComplete="off"
                      aria-label={f.label}
                      placeholder={placeholder}
                      maxLength={100}
                      value={values[i]}
                      onChange={(e) => edit(i, e.target.value)}
                    />
                    {f.unit && <span>{f.unit}</span>}
                  </label>
                )}
              </fieldset>
            );
          })}
          {!record && (
            <>
              {error && (
                <p role="alert" className={s.wrong}>
                  {error}
                </p>
              )}
              <div className={s.actions}>
                <button type="submit" className={s.primary} disabled={!ready || busy}>
                  {busy ? "正在保存…" : "提交并看解析"}
                </button>
                {prior && (
                  <button
                    type="button"
                    disabled={busy}
                    className={s.outline}
                    onClick={() => {
                      stash();
                      setError("");
                    }}
                  >
                    取消重练
                  </button>
                )}
              </div>
              <p className={s.muted}>
                {storageFailed
                  ? "当前浏览器无法保留草稿，请完成后提交。"
                  : draft
                    ? "草稿已留在本机。提交后同步到云端。"
                    : "提交后保存首次作答，可反复练习。"}
              </p>
            </>
          )}
        </form>
        {record && outcome && (
          <div className={s.answer} tabIndex={-1} ref={feedback}>
            <div className={s.topline}>
              <h3>
                {outcome === "pending"
                  ? "对照解析，自评思路"
                  : outcome === "right"
                    ? "答对了"
                    : outcome === "mastered"
                      ? "已自评掌握"
                      : "建议再练"}
              </h3>
              <span>已保存</span>
            </div>
            <h4>{record.mark.example || record.mark.rubric ? "参考解法" : "参考答案"}</h4>
            {record.mark.example && <p>符合全部条件的方案都可以，下面只举一种。</p>}
            {record.mark.answers.map((a, i) => (
              <p key={i}>
                <strong>{p.fields[i].label}　</strong>
                {a}
              </p>
            ))}
            {record.mark.solutionFigure && <Diagram svg={record.mark.solutionFigure} label="解析图" />}
            <h4>分步解析</h4>
            <ol>
              {record.mark.steps.map((step, i) => (
                <li key={i}>
                  <b>{i + 1}</b>
                  <p>{step}</p>
                </li>
              ))}
            </ol>
            <aside className={s.trap}>
              <strong>易错提醒　</strong>
              {record.mark.trap}
            </aside>
            {record.mark.rubric && (
              <section className={s.self}>
                <h4>自查要点</h4>
                <p>
                  文字理由由你自评，意思说清楚即可。
                  {record.self ? "已记录本次自评。" : "逐条核对，做到的就打勾。"}
                </p>
                {record.mark.rubric.map((criterion, i) =>
                  record.self ? (
                    <p key={i}>· {criterion}</p>
                  ) : (
                    <label key={i}>
                      <input
                        type="checkbox"
                        disabled={busy}
                        checked={!!ticks[i]}
                        onChange={(e) => {
                          const copy = ticks.slice();
                          copy[i] = e.target.checked;
                          setTicks(copy);
                        }}
                      />
                      {criterion}
                    </label>
                  ),
                )}
                {!record.self &&
                  (record.mark.checks.includes(false) ? (
                    <p>客观题还有错项，重练后再自评。</p>
                  ) : (
                    <div className={s.actions}>
                      <button
                        type="button"
                        className={s.primary}
                        disabled={busy || !canCheck}
                        onClick={() => send("mastered")}
                      >
                        我已掌握
                      </button>
                      <button
                        type="button"
                        className={s.outline}
                        disabled={busy}
                        onClick={() => send("review")}
                      >
                        标记再练
                      </button>
                    </div>
                  ))}
              </section>
            )}
            {error && (
              <p role="alert" className={s.wrong}>
                {error}
              </p>
            )}
            {record.first.some((v, i) => v !== values[i]) && (
              <details className={s.hint}>
                <summary>回看首次作答</summary>
                {record.first.map((v, i) => (
                  <p key={i}>
                    {p.fields[i].label}　{display(p.fields[i], v)}
                  </p>
                ))}
              </details>
            )}
            <div className={s.actions}>
              <button type="button" className={s.outline} disabled={busy} onClick={retry}>
                重新练习
              </button>
              {again >= 0 && (
                <button type="button" className={s.outline} disabled={busy} onClick={() => move(again)}>
                  回看第 {again + 1} 题
                </button>
              )}
            </div>
          </div>
        )}
      </article>
      {day && completed === prompts.length && record && (
        <aside className={s.sheet}>
          <h2>今天的 {completed} 题都练过了</h2>
          <p className={s.muted}>
            {count
              ? "还有 " + count + " 题待自评或订正，打开选题就能逐一回看。"
              : "挑一道题，遮住解析，说一说你是怎么检查结果的。"}
          </p>
          <div className={s.actions}>
            <a className={s.primary} href={directory}>
              {topic === "day7" ? "查看五项能力复测报告" : "查看一周进度"} →
            </a>
            {count > 0 && (
              <button
                type="button"
                className={s.outline}
                onClick={() => {
                  setFilter(true);
                  setList(true);
                  window.scrollTo({ top: 0, behavior: "instant" });
                }}
              >
                只看待自评和再练题
              </button>
            )}
          </div>
        </aside>
      )}
      <nav className={s.bottom} aria-label="切换题目">
        <button
          className={s.outline}
          type="button"
          disabled={index === 0 || busy}
          onClick={() => move(index - 1)}
        >
          ← 上一题
        </button>
        {index + 1 < prompts.length ? (
          <button type="button" className={s.outline} disabled={busy} onClick={() => move(index + 1)}>
            下一题 →
          </button>
        ) : next >= 0 && next !== index ? (
          <button type="button" className={s.outline} disabled={busy} onClick={() => move(next)}>
            继续第 {next + 1} 题 →
          </button>
        ) : (
          <a className={s.outline} href={directory}>
            {day ? "回七天安排" : "回专项首页"} →
          </a>
        )}
      </nav>
    </main>
  );
}
