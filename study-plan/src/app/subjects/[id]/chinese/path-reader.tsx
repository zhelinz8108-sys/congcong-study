"use client";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { loadCloudState, saveCloudState } from "@/lib/cloud-progress";
import {
  courses,
  skills,
  bySkill,
  domains,
  days,
  stages,
  bookTask,
  remedies,
  type Course,
} from "@/lib/chinese-path/catalogue";
import { semesters } from "@/lib/chinese-path/semesters";
import { mock } from "@/lib/chinese-path/mock";
import { diagnosis } from "@/lib/chinese-path/diagnosis";
import { names } from "@/lib/chinese-path/skills";
import {
  code,
  due,
  last,
  placement,
  mastery,
  forSkill,
  type Log,
  type Entry,
} from "@/lib/chinese-path/records";
import { Lesson, type Task } from "./lesson";
import css from "./path.module.css";

type Passage = {
  id: string;
  title: string;
  genre: string;
  difficulty: string;
  focus: string;
  length: number;
};
type Props = { base: string; profile: string; passages: Passage[] };
const tabs = [
  "今日学习",
  "起点诊断",
  "五年路径",
  "技能树",
  "阅读与整书",
  "写作档案",
  "复习与报告",
];
const schoolDays = days.slice(0, 5);
const defaults = { week: 0, minutes: 25, weekend: 45 };
type Bookmark = typeof defaults;
const scope = "chinese:path-bookmark:v1";
const date = (t: number | string) =>
  new Date(t).toLocaleDateString("zh-CN", { timeZone: "Asia/Shanghai" });
const done = (log: Log, n: number) =>
  schoolDays.filter((_, i) => log[code(n, i)]).length;
const resume = (log: Log, n: number) =>
  Math.max(
    0,
    schoolDays.findIndex((_, i) => !log[code(n, i)]),
  );
const termWeeks = (term: number) => courses.slice(term * 18, term * 18 + 18);
function safeBookmark(x: Bookmark) {
  return {
    week: Number.isInteger(x?.week) && courses[x.week] ? x.week : 0,
    minutes: [15, 20, 25, 30].includes(x?.minutes) ? x.minutes : 25,
    weekend: [0, 40, 45, 50, 60].includes(x?.weekend) ? x.weekend : 45,
  };
}
export default function PathReader(props: Props) {
  const [data, setData] = useState<{ prefs: Bookmark; log: Log }>();
  const [failed, setFailed] = useState(false);
  const { profile, base } = props;
  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/chinese/path", {
        cache: "no-store",
        signal: AbortSignal.timeout(20000),
      }).then(async (r) => {
        if (!r.ok) throw Error();
        return r.json();
      }),
      loadCloudState(scope, scope + ":" + profile, defaults),
    ])
      .then(([response, prefs]) => {
        if (response.profile !== profile || !response.log) throw Error();
        if (active) setData({ prefs: safeBookmark(prefs), log: response.log });
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [profile]);
  return (
    <main className={css.reader} data-chinese-path="v1">
      <Link href={base.slice(0, -8)} className={css.back}>
        ← 语文首页
      </Link>
      <header className={css.hero}>
        <Image
          src="/chinese-term/cover.webp"
          width={2061}
          height={763}
          alt=""
          unoptimized
          loading="eager"
        />
        <div>
          <span className={css.kicker}>五年级上册 — 九年级下册</span>
          <h1>五年语文课</h1>
          <p>10 学期　180 周　113 项技能</p>
        </div>
      </header>
      {data ? (
        <Workspace {...props} key={profile} initialData={data} />
      ) : failed ? (
        <section className={css.paper} role="alert">
          未能读取当前档案，已暂停提交以保护记录。
          <button onClick={() => location.reload()}>刷新重试</button>
        </section>
      ) : (
        <p role="status">正在读取学习进度…</p>
      )}
      <footer className={css.row}>
        <Link href={base + "/term-review"}>六上期末总复习</Link>
        <Link href={base + "/annual-knowledge"}>知识积累</Link>
        <Link href={base + "/six"}>六上同步练习</Link>
        <Link href={base + "/reading"}>阅读专项</Link>
        <Link href={base + "/mistakes"}>阅读错题</Link>
      </footer>
    </main>
  );
}

function Workspace({
  initialData,
  profile,
  base,
  passages,
}: Props & { initialData: { prefs: Bookmark; log: Log } }) {
  const [log, setLog] = useState(initialData.log);
  const [prefs, setPrefs] = useState(initialData.prefs);
  const params = useSearchParams();
  const [tab, setTab] = useState(params.get("tab") === "writing" ? 5 : 0);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);
  const [task, setTask] = useState<Task>(() => ({
    week: prefs.week,
    day: resume(log, prefs.week),
    attempt: 0,
  }));
  const [mockPart, setMockPart] = useState<number | null>(null);
  const [domain, setDomain] = useState("R");
  const [filter, setFilter] = useState("");
  const [diagnostic, setDiagnostic] = useState(() =>
    diagnosis.findIndex((_, i) => !log[code(i, 8)]),
  );
  const w = courses[prefs.week],
    term = w.term;
  const taught = termWeeks(term),
    count = taught.reduce((n, c) => n + done(log, c.number), 0);
  const probes = diagnosis.filter((_, i) => log[code(i, 8)]).length;
  const queue = courses
    .flatMap((c) => ([5, 6] as const).flatMap((d) => due(log, c, d) ?? []))
    .sort((a, b) => a.at - b.at);
  const today = queue.filter((q) => q.at <= now);
  const scores = (tab === 3 || tab === 6 ? skills : []).map((s) => ({
    ...s,
    ...mastery(forSkill(log, s.id)),
  }));
  const entries = Object.values(log).sort(
    (a, b) => Date.parse(b.submittedAt) - Date.parse(a.submittedAt),
  );
  const errors = entries.filter((e) => e.feedback.reason && e.answer.day < 7);
  const openError = errors.find(
    (e) =>
      !log[code(e.answer.week, 9, e.answer.day)] &&
      last(log, e.answer.week, e.answer.day) === e,
  );
  const current = courses[task.week];
  const isPractice = task.day === 5 || task.day === 6;
  function bookmark(next: Bookmark) {
    setPrefs(next);
    saveCloudState(scope, scope + ":" + profile, next);
  }
  function focus(id = "path-nav") {
    requestAnimationFrame(() =>
      document.getElementById(id)?.scrollIntoView({ block: "start" }),
    );
  }
  function browse(i: number) {
    setTab(i);
    if (i === 0 && task.day >= 5)
      setTask({ week: w.number, day: resume(log, w.number), attempt: 0 });
    if (i === 1) setDiagnostic(diagnosis.findIndex((_, j) => !log[code(j, 8)]));
    focus();
  }
  function go(n: number, d?: number, a = 0) {
    setTask({ week: n, day: d ?? resume(log, n), attempt: a });
    if (n !== prefs.week && d !== 5 && d !== 6) bookmark({ ...prefs, week: n });
    setTab(0);
    focus(d === undefined ? "path-nav" : "lesson");
  }
  function next() {
    if (task.day >= 5) {
      browse(task.day === 7 ? 4 : 6);
      return;
    }
    for (let step = 1; step <= 900; step++) {
      const i = (task.week * 5 + task.day + step) % 900;
      if (!log[code(Math.floor(i / 5), i % 5)]) {
        go(Math.floor(i / 5), i % 5);
        return;
      }
    }
    browse(6);
  }
  function onSave(id: string, entry: Entry) {
    const saved = { ...log, [id]: entry };
    setLog((l) => ({ ...l, [id]: entry }));
    const n = entry.answer.week;
    if (
      entry.answer.day < 5 &&
      n === prefs.week &&
      done(saved, n) === 5 &&
      done(log, n) < 5 &&
      n + 1 < courses.length
    ) {
      saveCloudState(scope, scope + ":" + profile, { ...prefs, week: n + 1 });
    }
  }
  function link(c: Course, d?: number, label?: string, a = 0) {
    return (
      <button onClick={() => go(c.number, d, a)}>
        {label ?? c.placement + " · " + c.title}
      </button>
    );
  }
  function tree(id: string) {
    setDomain(id[0]);
    setFilter(id);
    browse(3);
  }
  function weekButton(c: Course) {
    return (
      <details key={c.number}>
        <summary>
          第 {c.week} 周　{c.title}　
          <small>
            {names[c.skill]} · {done(log, c.number)}/5
          </small>
        </summary>
        <p>{c.method}</p>
        <p>
          积累　{c.cue}　·　{c.checkpoint}
        </p>
        <p>写作　{c.write}</p>
        <p>
          回顾　
          {c.support !== null
            ? courses[c.support].title
            : bySkill[c.skill].requires
                .map((id: string) => names[id])
                .join("、") || "预习与起点诊断"}
        </p>
        <div className={css.row}>
          {schoolDays.map((s, d) => (
            <button key={s} onClick={() => go(c.number, d)}>
              {log[code(c.number, d)] ? "✓ " : ""}
              {d + 1} {s}
            </button>
          ))}
        </div>
      </details>
    );
  }
  const lessonProps = { profile, log, onSave, go, minutes: prefs.minutes };
  return (
    <>
      <nav id="path-nav" className={css.row} aria-label="语文学习导航">
        {tabs.map((t, i) => (
          <button key={t} aria-pressed={tab === i} onClick={() => browse(i)}>
            {t}
            {i === 6 && today.length ? " · " + today.length : ""}
          </button>
        ))}
      </nav>
      <div className={css.bar}>
        <div className={css.row}>
          <select
            aria-label="学期"
            value={term}
            onChange={(e) => {
              const rows = termWeeks(+e.target.value);
              go((rows.find((c) => done(log, c.number) < 5) ?? rows[0]).number);
              if (tab > 0) setTab(tab);
            }}
          >
            {semesters.map((s, i) => (
              <option key={s.name} value={i}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            aria-label="教学周"
            value={w.number}
            onChange={(e) => {
              go(+e.target.value);
              if (tab > 0) setTab(tab);
            }}
          >
            {taught.map((c) => (
              <option key={c.number} value={c.number}>
                第 {c.week} 周 · {c.title}
              </option>
            ))}
          </select>
          <span>
            单元 {w.unit + 1}　·　{count} / 90 课
          </span>
        </div>
        <progress value={count} max={90} aria-label="学期进度" />
        <details>
          <summary>
            每天 {prefs.minutes} 分钟 · 周末
            {prefs.weekend ? prefs.weekend + " 分钟" : "休息"}
          </summary>
          <div className={css.row}>
            <label>
              工作日{" "}
              <select
                value={prefs.minutes}
                onChange={(e) =>
                  bookmark({ ...prefs, minutes: +e.target.value })
                }
              >
                {[15, 20, 25, 30].map((m) => (
                  <option key={m} value={m}>
                    {m} 分钟
                  </option>
                ))}
              </select>
            </label>
            <label>
              周末{" "}
              <select
                value={prefs.weekend}
                onChange={(e) =>
                  bookmark({ ...prefs, weekend: +e.target.value })
                }
              >
                {[0, 40, 45, 50, 60].map((m) => (
                  <option key={m} value={m}>
                    {m ? m + " 分钟" : "休息"}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p>
            按完成顺序推进，忙时停一天也不会跳课。整篇作文可以分两次写，学校已读的书直接拿来做笔记。
          </p>
        </details>
      </div>
      {tab === 0 && (
        <>
          {probes < 12 && (
            <div className={css.prompt}>
              <strong>第一次来？</strong>
              <button onClick={() => browse(1)}>
                {probes ? "继续诊断 " + probes + "/12" : "先做起点诊断 →"}
              </button>
            </div>
          )}
          {today.length > 0 && !isPractice && (
            <div className={css.prompt}>
              有 {today.length} 项到了复习时间。
              {link(
                courses[today[0].week],
                today[0].day,
                "先做一项 · " + days[today[0].day],
                today[0].attempt,
              )}
            </div>
          )}
          <div className={css.row + " " + css.daily}>
            {days.slice(0, 5).map((s, i) => (
              <button
                key={s}
                aria-pressed={task.day === i}
                onClick={() => go(w.number, i)}
              >
                <span>{log[code(w.number, i)] ? "✓" : i + 1} </span>
                {s}
              </button>
            ))}
          </div>
          <p className={css.subtle}>
            今天 ·{" "}
            {task.day === 4
              ? "限时 " + w.limit + " 分钟，余下时间订正"
              : task.day === 7
                ? "周末自由阅读"
                : "回顾 3 分钟，练习 " +
                  (prefs.minutes - 6) +
                  " 分钟，小结 3 分钟"}
            　
            {task.day < 5 && w.support !== null && (
              <button onClick={() => go(w.support!, 0)}>回看上周</button>
            )}
          </p>
          <Lesson
            key={code(task.week, task.day, task.attempt)}
            {...lessonProps}
            {...task}
            next={next}
          />
          <section className={css.paper}>
            <h3>
              {isPractice
                ? current.placement + " · 复习目标"
                : "本周要练的本领"}
            </h3>
            <p>
              {names[current.skill]} · {current.thinking}。{current.method}
            </p>
            <p>把它用到生活里　{current.write}</p>
            <div className={css.row}>
              <button onClick={() => tree(current.skill)}>
                看前置技能与进阶
              </button>
              <button onClick={() => browse(4)}>
                周末读《{w.context.book}》
              </button>
              {done(log, w.number) === 5 && (
                <button className={css.primary} onClick={next}>
                  本周已学完，继续下一课
                </button>
              )}
            </div>
          </section>
        </>
      )}
      {tab === 1 && (
        <>
          {diagnostic >= 0 && (
            <Lesson
              {...lessonProps}
              key={"q" + diagnostic}
              day={8}
              week={diagnostic}
              attempt={0}
              next={() => {
                const n = diagnosis.findIndex((_, i) => !log[code(i, 8)]);
                setDiagnostic(n);
                focus(n === -1 ? "diagnosis" : "lesson");
              }}
            />
          )}
          <section id="diagnosis" className={css.paper}>
            <h2>我的起点 · {probes} / 12</h2>
            <p>
              每个领域先试两题。建议只针对抽到的技能，不能换算成分数或年级。各条路径可以分开学。
            </p>
            {Object.entries(domains).map(([k, name]) => {
              const result = placement(log, k, term);
              return (
                <div key={k} className={css.line}>
                  <h3>
                    {name}　{result ? result.correct + " / 2" : "待测"}
                  </h3>
                  {result && (
                    <>
                      <p>
                        {result.correct === 2
                          ? "两次判断都准确，试一次独立运用。"
                          : "先补「" +
                            names[result.start.skill] +
                            "」，再试换材料。"}
                      </p>
                      {link(result.start, result.correct === 2 ? 2 : 0)}
                    </>
                  )}
                </div>
              );
            })}
            <details>
              <summary>回看已答题</summary>
              {diagnosis.map(
                (q, i) =>
                  log[code(i, 8)] && (
                    <button
                      key={i}
                      onClick={() => {
                        setDiagnostic(i);
                        focus("lesson");
                      }}
                    >
                      {i + 1} · {names[q.skill]}
                    </button>
                  ),
              )}
            </details>
          </section>
        </>
      )}
      {tab === 2 && (
        <section className={css.paper}>
          <h2>五年路线 · 按学期展开</h2>
          <button
            onClick={() => {
              setMockPart(null);
              setTab(7);
              focus("mock");
            }}
          >
            中考综合练习 · 原创一卷 →
          </button>
          <p>
            先观察和复述，再分析与论证，最后独立完成综合任务。每六周有一次跨题型练习。
          </p>
          {semesters.map((s, t) => {
            const rows = termWeeks(t);
            const fresh = rows.filter((c) => bySkill[c.skill].first === c),
              spiral = rows.filter((c) => bySkill[c.skill].first !== c);
            return (
              <details key={s.name} open={term === t}>
                <summary>
                  {s.name}　{s.title}
                </summary>
                <p>
                  {s.goal}。项目　{s.project}。
                </p>
                <p>
                  新学　
                  {fresh.map((c) => names[c.skill]).join("、") ||
                    "集中迁移，沿用前期技能"}
                </p>
                {spiral.length > 0 && (
                  <p>强化　{spiral.map((c) => names[c.skill]).join("、")}</p>
                )}
                <p>
                  整书　《{s.book}》　{s.question}
                </p>
                <p>教材联读线索（请按手中版本核对）　{s.connection}</p>
                <p>
                  学期检验　{rows[17].transfer}　再完成《{rows[17].title}
                  》的综合题。先独立做到两项自查，再隔周换例。困难时回看前置技能，提前完成可试跨书比较。
                </p>
                {rows.map(weekButton)}
                <aside>
                  假期可选　选本学期一份旧稿，先遮住反馈重写。再读一本自选书，
                  {s.compare}。留出整周休息。
                </aside>
              </details>
            );
          })}
        </section>
      )}
      {tab === 3 && (
        <section className={css.paper}>
          <h2>技能树 · {skills.length} 项</h2>
          <div className={css.row}>
            {Object.entries(domains).map(([k, v]) => (
              <button
                key={k}
                aria-pressed={domain === k}
                onClick={() => {
                  setDomain(k);
                  setFilter("");
                }}
              >
                {v}
              </button>
            ))}
          </div>
          <input
            aria-label="筛选技能"
            placeholder="在本领域按名称或编号查找"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          {filter && (
            <button onClick={() => setFilter("")}>显示本领域全部</button>
          )}
          {scores
            .filter(
              (s) =>
                s.id[0] === domain &&
                (s.id + s.name).includes(filter.trim().toUpperCase()),
            )
            .map((s) => (
              <details key={s.id} open={s.id === filter}>
                <summary>
                  {s.id}　{s.name}　
                  <small>
                    {s.weak
                      ? "待补强"
                      : s.level === 5
                        ? "稳定"
                        : s.total
                          ? "练习中"
                          : "待学习"}{" "}
                    · L{s.level}
                  </small>
                </summary>
                <p>
                  {s.first.purpose}
                  {s.first.method}
                </p>
                <p>
                  建议首学 {s.first.context.name} · 熟练目标 {s.target} · 难度{" "}
                  {s.first.level}/5
                </p>
                <p>
                  下一级　{stages[s.level]}。独立达标 {s.good}/{s.tries} 次。
                </p>
                {[
                  [s.requires, "先修"],
                  [s.next, "后续"],
                ].map(([ids, label]) => (
                  <div key={String(label)} className={css.row}>
                    {label}　
                    {typeof ids !== "string" && ids.length
                      ? ids.map((id) => (
                          <button key={id} onClick={() => tree(id)}>
                            {id} {names[id]}
                          </button>
                        ))
                      : label === "先修"
                        ? "可直接开始"
                        : "综合应用"}
                  </div>
                ))}
                {s.lessons.map((c) => (
                  <div key={c.number}>{link(c)}</div>
                ))}
              </details>
            ))}
        </section>
      )}
      {tab === 4 && (
        <section className={css.paper}>
          <h2>阅读与整本书</h2>
          <Link href={base + "/methods"}>按题型学阅读答题技巧 →</Link>
          <h3>
            《{w.context.book}》 ·{" "}
            {prefs.weekend
              ? "周末可选 " + prefs.weekend + " 分钟"
              : "周末休息，可自由选读"}
          </h3>
          {bookTask(w).map((s) => (
            <p key={s}>{s}</p>
          ))}
          {link(w, 7, "写一页阅读笔记")}
          <details>
            <summary>按手中版本分段读 · 18 周</summary>
            {w.context.parts.map((s, i) => (
              <p key={s}>
                第 {i * 6 + 1}–{i * 6 + 6} 周　{s}
              </p>
            ))}
            <p>{w.context.compare}</p>
            {taught.map(
              (c) =>
                log[code(c.number, 7)] && (
                  <p key={c.number}>
                    {link(c, 7, "第 " + c.week + " 周")}{" "}
                    {log[code(c.number, 7)].answer.text}
                  </p>
                ),
            )}
          </details>
          <h3>本学期 · 证据标注与独立作答</h3>
          <div className={css.list}>
            {taught.map((c) => (
              <button key={c.number} onClick={() => go(c.number, 2)}>
                第 {c.week} 周　{c.title}　·　{names[c.skill]}{" "}
                {log[code(c.number, 2)] && "✓"}
              </button>
            ))}
          </div>
          <h3>长文专项 · 沿用原阅读档案</h3>
          {["基础", "提高", "挑战"].map((level) => (
            <details key={level}>
              <summary>{level}</summary>
              {passages
                .filter((p) => p.difficulty === level)
                .map((p) => (
                  <p key={p.id}>
                    <Link
                      href={base + "/reading/session/" + p.id}
                      prefetch={false}
                    >
                      {p.title} · {p.genre} · 约 {p.length} 字
                    </Link>
                    　{p.focus}
                  </p>
                ))}
            </details>
          ))}
          <Link href={base + "/mistakes"}>看原阅读专项错题 →</Link>
        </section>
      )}
      {tab === 5 && (
        <section className={css.paper}>
          <h2>写作档案</h2>
          <Link href={base + "/methods?group=writing"}>从选材到修改，看写作示范 →</Link>
          <p>
            每次挑一个角度细读，保留自己的声音。选一份习作可以继续修改，也能对照三版和修改理由。
          </p>
          {link(w, 3, "本周写作 · " + w.title)}
          <h3>
            已存作品 · {courses.filter((c) => log[code(c.number, 3)]).length} 篇
          </h3>
          {courses
            .filter((c) => log[code(c.number, 3)])
            .reverse()
            .map((c) => (
              <details key={c.number}>
                <summary>
                  {c.placement}　{c.title}
                </summary>
                <p>{c.write}</p>
                {["初稿", "修改稿", "定稿"].map((s, i) => {
                  const v = log[code(c.number, 3, i)];
                  return v ? (
                    <div className={css.line} key={i}>
                      {link(c, 3, s + " · " + date(v.submittedAt), i)}
                      <p>{v.answer.text}</p>
                      <p>{v.answer.note}</p>
                      <details>
                        <summary>逐段反馈</summary>
                        {v.feedback.notes.map((n, j) => (
                          <p key={j}>{n}</p>
                        ))}
                      </details>
                    </div>
                  ) : log[code(c.number, 3, i - 1)] ? (
                    <div key={i}>{link(c, 3, "写" + s, i)}</div>
                  ) : null;
                })}
              </details>
            ))}
          <h3>本学期 · 写作题库</h3>
          <div className={css.list}>
            {taught.map((c) => (
              <button key={c.number} onClick={() => go(c.number, 3)}>
                第 {c.week} 周　{c.write}
              </button>
            ))}
          </div>
        </section>
      )}
      {tab === 7 && (
        <>
          <section id="mock" className={css.paper}>
            <h2>中考综合练习 · 原创一卷</h2>
            <p>
              这份自测含五部分，共建议 95
              分钟。可分天练习，每部分独立计时，提交后对照要点自评。题型和时间由本课程设计，不代表无锡官方安排。
            </p>
            <div className={css.list}>
              {mock.map((m, i) => (
                <button
                  key={i}
                  aria-pressed={mockPart === i}
                  onClick={() => {
                    setMockPart(i);
                    focus("lesson");
                  }}
                >
                  {i + 1}　{m.title} · {m.minutes} 分钟　
                  {log[code(i, 10)] &&
                    "✓ 已存 · " + log[code(i, 10)].answer.seconds + " 秒"}
                </button>
              ))}
            </div>
            <button onClick={() => browse(6)}>返回复习报告</button>
          </section>
          {mockPart !== null && (
            <Lesson
              {...lessonProps}
              day={10}
              key={"mock" + mockPart}
              week={mockPart}
              attempt={0}
              next={() => {
                if (mockPart < mock.length - 1) {
                  setMockPart(mockPart + 1);
                  focus("lesson");
                } else {
                  setMockPart(null);
                  focus("mock");
                }
              }}
            />
          )}
        </>
      )}
      {tab === 6 && (
        <section className={css.paper}>
          <h2>复习与成长报告</h2>
          <button
            onClick={() => {
              setMockPart(null);
              setTab(7);
              focus("mock");
            }}
          >
            中考综合练习 · 原创一卷 →
          </button>
          <p>
            {w.context.name}已完成 {count} / 90 课　·　五年累计{" "}
            {courses.reduce((n, c) => n + done(log, c.number), 0)} / 900 课
          </p>
          <h3>下一步</h3>
          {openError &&
            bySkill[courses[openError.answer.week].skill].requires
              .filter(
                (id: string) =>
                  !scores.find((s) => s.id === id && s.level >= 2),
              )
              .map((id: string) => (
                <div key={id}>
                  {link(
                    bySkill[id].first,
                    0,
                    "还缺少前置练习记录 · " + names[id],
                  )}
                </div>
              ))}
          {openError ? (
            <aside>
              先处理「{openError.feedback.reason}」。
              {remedies[openError.feedback.reason]}{" "}
              {link(
                courses[openError.answer.week],
                openError.answer.day,
                "回原题订正",
                openError.answer.attempt,
              )}
            </aside>
          ) : (
            <p>{link(w, resume(log, w.number), "继续本周课程")}</p>
          )}
          <h3>到期复习 · {today.length} 项</h3>
          <p>
            默写和换例分开安排，先完成第 2、3
            天才会加入。每天优先一两项，遇到错题缩短间隔。
          </p>
          {queue.slice(0, 15).map((q) => (
            <div key={code(q.week, q.day, q.attempt)} className={css.line}>
              {date(q.at)}　{days[q.day]}　
              {q.at <= now
                ? link(courses[q.week], q.day, courses[q.week].title, q.attempt)
                : courses[q.week].title}
            </div>
          ))}
          <h3>按领域看变化</h3>
          {Object.entries(domains).map(([k, label]) => {
            const attempts = entries.filter(
              (e) =>
                [2, 3, 4, 6].includes(e.answer.day) &&
                courses[e.answer.week].skill[0] === k,
            );
            const area = scores.filter((s) => s.id[0] === k);
            const ratio = (list: Entry[]) =>
              list.length
                ? list.filter(
                    (e) => e.feedback.quality === 2 && !e.answer.hints,
                  ).length +
                  "/" +
                  list.length
                : "暂无";
            return (
              <div key={k} className={css.line}>
                <strong>{label}</strong>
                <p>
                  练过 {area.filter((s) => s.total).length}/{area.length}{" "}
                  项　·　独立达标　最近 {ratio(attempts.slice(0, 5))}　前一组{" "}
                  {ratio(attempts.slice(5, 10))}
                </p>
                {area
                  .filter((s) => s.weak || s.level >= 3)
                  .map((s) => (
                    <button key={s.id} onClick={() => tree(s.id)}>
                      {s.name} · {s.weak ? "需回练" : "L" + s.level}
                    </button>
                  ))}
              </div>
            );
          })}
          <details>
            <summary>错题、待核对与订正记录 · {errors.length}</summary>
            {errors.map((e) => {
              const a = e.answer;
              return (
                <p key={code(a.week, a.day, a.attempt)}>
                  {e.feedback.reason}　
                  {link(courses[a.week], a.day, undefined, a.attempt)}　
                  {log[code(a.week, 9, a.day)]?.answer.text}
                </p>
              );
            })}
          </details>
          <details>
            <summary>怎么看掌握等级</summary>
            <p>
              选择和默写自动核对，文字题以自评为主，结合提示、作答时间、间隔和复测。L0
              为尚缺证据。以下是学习建议，不能折算成校内成绩。
            </p>
            {stages.slice(0, 5).map((s, i) => (
              <p key={s}>
                L{i + 1}　{s}
              </p>
            ))}
          </details>
          <p>
            课程使用原创练习、仿拟情境和古诗文短引。无锡情境为教学设计，数据为模拟。考试练习不代表官方真题、题型权重或评分标准。
          </p>
        </section>
      )}
    </>
  );
}
