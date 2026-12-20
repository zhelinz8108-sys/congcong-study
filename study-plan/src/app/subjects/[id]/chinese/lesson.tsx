"use client";
import { useEffect, useState } from "react";
import {
  assignment,
  courses,
  days,
  bySkill,
  remedies,
} from "@/lib/chinese-path/catalogue";
import { names } from "@/lib/chinese-path/skills";
import { mock } from "@/lib/chinese-path/mock";
import { diagnosis } from "@/lib/chinese-path/diagnosis";
import {
  code,
  initial,
  parseAnswer,
  type ResponseData,
  type Log,
  type Entry,
} from "@/lib/chinese-path/records";
import { comparison, lenses } from "@/lib/chinese-path/writing";
import css from "./path.module.css";

export type Task = { week: number; day: number; attempt: number };
type Props = Task & {
  profile: string;
  log: Log;
  onSave: (id: string, entry: Entry) => void;
  next: () => void;
  go: (week: number, d?: number, a?: number) => void;
  minutes: number;
};
const versions = ["初稿", "修改稿", "定稿"];
function checks(day: number, n: number) {
  const w = courses[n];
  if (day === 1) return ["用自己的话改正原答", "能解释为什么这样改"];
  if (day === 3)
    return ["按写作要求完成，读者能看懂", "有具体细节或理由，已经读过一遍"];
  if (day === 4 && w.project)
    return ["回应材料和每个分问", "说明依据和推理，没有扩大结论"];
  if (day === 7) return ["标出章节或页码", "把原书事实与个人想法分开"];
  return w.criteria;
}
function Timer({ start, limit }: { start: number; limit: number }) {
  const [time, setTime] = useState(start);
  useEffect(() => {
    const t = setInterval(() => setTime(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = limit * 60 - Math.floor((time - start) / 1000);
  return (
    <p className={css.clock}>
      {left <= 0
        ? "已到建议时间，可以继续作答"
        : "剩余 " + Math.floor(left / 60) + " 分 " + (left % 60) + " 秒"}
    </p>
  );
}

export function Lesson({
  week,
  day,
  attempt,
  profile,
  log,
  onSave,
  next,
  go,
  minutes,
}: Props) {
  const exam = day === 10 ? mock[week] : null;
  const isTest = day === 8;
  const w = courses[week],
    probe = isTest ? diagnosis[week] : null;
  const id = code(week, day, attempt),
    entry = log[id];
  const earlier = attempt ? log[code(week, day, attempt - 1)] : undefined;
  const storageKey = "path-draft:v1:" + profile + ":" + id;
  const [answer, setAnswer] = useState<ResponseData>(() => {
    const a = initial(week, day, attempt);
    if (day === 3 && earlier) {
      a.text = earlier.answer.text;
      a.lens = earlier.answer.lens;
    }
    try {
      const data = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
      if (
        data &&
        data.week === week &&
        data.day === day &&
        data.attempt === attempt &&
        Array.isArray(data.marks) &&
        Array.isArray(data.ratings) &&
        data.ratings.length === lenses.length &&
        Array.isArray(data.checks) &&
        lenses[data.lens]
      )
        return data;
    } catch {}
    return a;
  });
  const [start, setStart] = useState(() => Date.now());
  const [running, setRunning] = useState(day !== 4 && !exam);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const a = entry?.answer ?? answer;
  const task = exam
    ? [exam.material, exam.prompt, exam.key]
    : probe
      ? [
          probe.prompt,
          "独立选出一项。不查资料，每题只记录第一次选择。",
          probe.options[probe.key],
        ]
      : assignment(w, day, attempt);
  const choices =
    probe?.options ??
    (day === 0
      ? w.correct === 0
        ? [w.model, w.weak]
        : [w.weak, w.model]
      : null);
  const open = !choices && day !== 5;
  const skill = exam?.skill ?? probe?.skill ?? w.skill;
  const rubrics = exam?.criteria ?? checks(day, week);
  function update(change: Partial<ResponseData>) {
    const data = { ...a, ...change };
    setAnswer(data);
    setError("");
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(data));
      setSaved(true);
    } catch {
      setSaved(false);
    }
  }
  async function send() {
    const value = parseAnswer({
      ...a,
      seconds: Math.min(
        86400,
        Math.max(1, Math.round((Date.now() - start) / 1000)),
      ),
    });
    if (!value) {
      setError(
        day === 2 && !a.marks.length
          ? "请在原文点选一处依据。"
          : day === 3 && attempt && !a.note.trim()
            ? "请写下你这次修改的理由。"
            : "请先完成选择、默写或文字作答。",
      );
      return;
    }
    if (earlier && day !== 5 && value.text === earlier.answer.text) {
      setError("请先修改文字或另选新例。");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/chinese/path", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile, answer: value }),
        signal: AbortSignal.timeout(20000),
      });
      const result = await response.json();
      if (!response.ok || id !== result.id) {
        setError(result.error || "保存失败，请重试。");
        return;
      }
      onSave(id, result.entry);
      try {
        sessionStorage.removeItem(storageKey);
      } catch {}
      document.getElementById("lesson")?.scrollIntoView();
    } catch {
      setError("还没能保存。请检查网络后重试。");
    } finally {
      setBusy(false);
    }
  }
  const heading = exam
    ? "中考综合练习 · 第 " + (week + 1) + " 部分 · " + exam.minutes + " 分钟"
    : probe
      ? "起点诊断 · " + (week + 1) + " / " + diagnosis.length
      : day === 4
        ? w.checkpoint
        : day === 3
          ? versions[attempt]
          : days[day];
  const show = running || entry;
  return (
    <section id="lesson" className={css.paper}>
      <div className={css.kicker}>
        {heading}　{skill} · {names[skill]}
        {day === 4 && " · " + w.limit + " 分钟"}
        {entry && "　✓ 已保存"}
      </div>
      <h2>
        {exam
          ? exam.title
          : probe
            ? "试一试，看从哪里学起"
            : day === 7
              ? "《" + w.context.book + "》阅读札记"
              : w.title}
      </h2>
      {day === 0 && (
        <>
          <p>{w.purpose}</p>
          <aside>
            <strong>老师这样读</strong>
            <p>{w.method}</p>
            <p>{w.routine}</p>
          </aside>
        </>
      )}
      {day === 1 && (
        <p>先回想，再默写。读音题用带声调的拼音，缺字题只填缺的字。</p>
      )}
      {!show && (
        <>
          <p>
            先准备纸笔，读题后独立完成。超时也能交卷。
            {!exam &&
              "本课预算 " + minutes + " 分钟，请把余下时间留给复核和订正。"}
          </p>
          <button
            className={css.primary}
            onClick={() => {
              setStart(Date.now());
              setRunning(true);
            }}
          >
            开始计时
          </button>
        </>
      )}
      {show && (
        <>
          {(day === 4 || exam) && !entry && (
            <Timer start={start} limit={exam?.minutes ?? w.limit} />
          )}
          {day === 3 && earlier && (
            <details>
              <summary>回看{versions[attempt - 1]}和段落建议</summary>
              <p>{earlier.answer.text}</p>
              {earlier.feedback.notes.map((s, i) => (
                <p key={i}>{s}</p>
              ))}
            </details>
          )}
          {day === 0 && week === 0 && (
            <details>
              <summary>跟老师一步步想</summary>
              <p>
                第一步，先读爸爸的问题。“雨天”是条件，“哪儿”是要找的地点。带着这两个词读通知，就知道该找哪一句。
              </p>
              <p>
                第二步，用手遮住下雨那一句。剩下的安排能直接回答爸爸吗？再移开手，看地点变了没有，时间有没有跟着变。
              </p>
              <p>
                最后，把自己当作送孩子的家长。读完你的回答，要是还得再问一遍几点送、送到哪儿，就把那个信息补上。
              </p>
            </details>
          )}
          <div className={css.source}>
            {day === 2 ? (
              <>
                {w.pieces.map((piece, i) => (
                  <button
                    key={i}
                    type="button"
                    className={css.mark}
                    aria-pressed={a.marks.includes(i)}
                    disabled={!!entry || busy}
                    onClick={() =>
                      update({
                        marks: a.marks.includes(i)
                          ? a.marks.filter((m) => m !== i)
                          : [...a.marks, i],
                      })
                    }
                  >
                    {piece}
                  </button>
                ))}
              </>
            ) : (
              task[0]
            )}
          </div>
          <p>{task[1]}</p>
          {choices && (
            <div className={css.list}>
              {choices.map((choice, i) => (
                <button
                  key={i}
                  disabled={!!entry || busy}
                  aria-pressed={a.choice === i}
                  onClick={() => update({ choice: i })}
                >
                  {String.fromCharCode(65 + i)}　{choice}
                  {entry && i === (probe?.key ?? w.correct) ? "　✓" : ""}
                </button>
              ))}
            </div>
          )}
          {!entry ? (
            <fieldset disabled={busy}>
              {(day === 1 || day === 5) && (
                <label>
                  默写区
                  <input
                    value={a.recall}
                    onChange={(e) => update({ recall: e.target.value })}
                    maxLength={80}
                    autoComplete="off"
                    placeholder="写字词、读音或补全句子"
                  />
                </label>
              )}
              {(day === 1 || day === 5) && /读什么|读音/.test(w.cue) && (
                <details>
                  <summary>输入带声调的韵母</summary>
                  <div className={css.row}>
                    {Array.from("āáǎàōóǒòēéěèīíǐìūúǔùǖǘǚǜ").map((s) => (
                      <button
                        key={s}
                        onClick={() =>
                          update({ recall: (a.recall + s).slice(0, 80) })
                        }
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  <p>先输入声母，再点一个带声调的字母，最后补上剩余字母。</p>
                </details>
              )}
              {open && (
                <>
                  {day === 3 && (
                    <>
                      <label>
                        本次精读哪一项
                        <select
                          value={a.lens}
                          onChange={(e) =>
                            update({ lens: Number(e.target.value) })
                          }
                        >
                          {lenses.map(([x], i) => (
                            <option key={x} value={i}>
                              {x}
                            </option>
                          ))}
                        </select>
                      </label>
                      <p>{lenses[a.lens][1]}</p>
                    </>
                  )}
                  {day === 2 || day === 6 || day === 1 ? (
                    <div>
                      {a.hints >= 1 && (
                        <aside>
                          {w.routine}
                          {a.hints >= 2 && <p>{w.method}</p>}
                        </aside>
                      )}
                      {a.hints < 2 && (
                        <button onClick={() => update({ hints: a.hints + 1 })}>
                          {a.hints ? "再看一步" : "需要提示"} · {a.hints}/2
                        </button>
                      )}
                    </div>
                  ) : null}
                  <label>
                    {day === 3 ? "我的" + versions[attempt] : "我的作答"}
                    <textarea
                      rows={day === 3 || exam ? 10 : 4}
                      maxLength={5000}
                      value={a.text}
                      onChange={(e) => update({ text: e.target.value })}
                      placeholder="先写自己的想法。不要填写真实姓名、住址或联系方式。"
                    />
                  </label>
                  <small>
                    {a.text.length} / 5000　{saved && "草稿暂存于本标签页"}
                  </small>
                  {day === 3 && (
                    <label>
                      修改说明{attempt === 0 ? "（初稿可选）" : ""}
                      <input
                        value={a.note}
                        maxLength={500}
                        placeholder="哪一句变了？为什么？"
                        onChange={(e) => update({ note: e.target.value })}
                      />
                    </label>
                  )}
                  {day === 3 && (
                    <details>
                      <summary>分项自评 · 可选 14 项，随本版保存</summary>
                      <p>
                        这次只选对文章有帮助的几项。短句练习可以跳过结构和人物。
                      </p>
                      {lenses.map(([title, tip], i) => (
                        <div className={css.line} key={title}>
                          <label>
                            {title}　
                            <select
                              value={a.ratings[i]}
                              onChange={(e) =>
                                update({
                                  ratings: a.ratings.map((r, j) =>
                                    i === j ? Number(e.target.value) : r,
                                  ),
                                })
                              }
                            >
                              <option value="0">本次略过</option>
                              <option value="1">想再改一改</option>
                              <option value="2">已做到</option>
                            </select>
                          </label>
                          <p>{tip}</p>
                          {earlier && earlier.answer.ratings[i] > 0 && (
                            <small>
                              上一版自评　
                              {earlier.answer.ratings[i] === 1
                                ? "想再改一改"
                                : "已做到"}
                            </small>
                          )}
                        </div>
                      ))}
                    </details>
                  )}
                  <h3>自评 · 做到哪项就勾哪项</h3>
                  {rubrics.map((s, i) => (
                    <label key={s} className={css.tick}>
                      <input
                        type="checkbox"
                        checked={a.checks[i]}
                        onChange={(e) =>
                          update({
                            checks: a.checks.map((v, k) =>
                              k === i ? e.target.checked : v,
                            ),
                          })
                        }
                      />
                      {s}
                    </label>
                  ))}
                  <label>
                    哪里还不确定
                    <select
                      value={a.reason}
                      onChange={(e) => update({ reason: e.target.value })}
                    >
                      <option value="">暂无，提交后核对</option>
                      {Object.keys(remedies).map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                </>
              )}
              <button className={css.primary} onClick={send}>
                {busy
                  ? "保存中…"
                  : probe
                    ? "提交选择"
                    : day === 3
                      ? "保存" + versions[attempt] + "并看建议"
                      : "提交并看讲解"}
              </button>
              {error && <p role="alert">{error}</p>}
            </fieldset>
          ) : (
            <div aria-live="polite">
              {open && (
                <>
                  <h3>
                    我的作答 · 自评 {a.checks.filter(Boolean).length} / 2 ·{" "}
                    {a.seconds} 秒
                  </h3>
                  <p>{a.text}</p>
                  {a.note && <p>改稿说明　{a.note}</p>}
                  {earlier && day === 3 && (
                    <aside>{comparison(earlier.answer.text, a.text)}</aside>
                  )}
                </>
              )}
              {a.recall && <p>我的默写　{a.recall}</p>}
              <aside>
                <strong>
                  {day === 3 ? "分段修改建议 · 规则提示" : "核对与讲解"}
                </strong>
                {entry.feedback.notes.map((s, i) => (
                  <p key={i}>{s}</p>
                ))}
                {!probe && (
                  <>
                    <h3>
                      {day === 3
                        ? "回扣本周方法"
                        : open
                          ? "参考思路 · 言之有据即可"
                          : "参考答案"}
                    </h3>
                    <p>{task[2]}</p>
                  </>
                )}
                {day === 0 && (
                  <>
                    <p>再看容易忽略的地方　{w.weak}</p>
                    <p>试着按上面的方法重新作答，明天再用自己的话改写。</p>
                  </>
                )}
                {entry.feedback.reason && (
                  <p>
                    <strong>{entry.feedback.reason}</strong>　
                    {remedies[entry.feedback.reason]}
                  </p>
                )}
              </aside>
              {day === 3 && attempt < 2 && (
                <button
                  className={css.primary}
                  onClick={() => go(week, 3, attempt + 1)}
                >
                  接着写{versions[attempt + 1]}
                </button>
              )}
              {!probe &&
                entry.feedback.reason &&
                bySkill[skill].requires.map((k: string) => (
                  <button key={k} onClick={() => go(bySkill[k].first.number)}>
                    补一补 · {names[k]}
                  </button>
                ))}
              {!probe && !exam && day !== 7 && (
                <Correction key={id} {...{ profile, week, day, onSave, log }} />
              )}
              <button className={css.primary} onClick={next}>
                {probe
                  ? week === 11
                    ? "看分领域建议"
                    : "下一题"
                  : day === 4
                    ? "继续学习 →"
                    : "下一步 →"}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function Correction({
  profile,
  week,
  day,
  onSave,
  log,
}: Pick<Props, "profile" | "week" | "day" | "onSave" | "log">) {
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const [reason, setReason] = useState("");
  const id = code(week, 9, day);
  async function submit() {
    if (!text.trim()) return;
    setMessage("保存中…");
    try {
      const r = await fetch("/api/chinese/path", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile,
          answer: { ...initial(week, 9, day), text, reason },
        }),
      });
      const data = await r.json();
      if (!r.ok || id !== data.id) throw Error();
      onSave(id, data.entry);
    } catch {
      setMessage("尚未保存，请重试。");
    }
  }
  if (log[id])
    return (
      <aside>
        我的订正与小结　{log[id].answer.text}
        <p>{remedies[log[id].answer.reason]}</p>
      </aside>
    );
  return (
    <details>
      <summary>写订正或一句学习小结</summary>
      <select
        aria-label="订正原因"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      >
        <option value="">回顾方法</option>
        {Object.keys(remedies).map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      <textarea
        aria-label="订正内容"
        rows={3}
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={1000}
        placeholder="对比原答，重写漏掉的一步，或用一句话说说今天学到了什么。"
      />
      <button disabled={!text.trim() || message === "保存中…"} onClick={submit}>
        保存订正
      </button>{" "}
      {message}
    </details>
  );
}
