import Link from "next/link";
import { cookies } from "next/headers";
import {
  FAMILY_ACCESS_COOKIE,
  STUDENT_PROFILE_COOKIE,
  parseStudentProfileCookie,
  verifyFamilyAccessToken,
} from "@/lib/family-access";
import { dayProgress, week, skills, dailyMinutes, revisitExamples } from "@/lib/math-week";
import { weeklyBank } from "@/server/math-week/bank";
import { evaluate } from "@/server/math-thinking/bank";
import { history } from "@/server/math-thinking/progress";
import s from "../thinking/thinking.module.css";
import w from "./week.module.css";

export const metadata = { title: "七天数学专项训练 · 六上数学" };
export const viewport = { width: "device-width", initialScale: 1, maximumScale: 5 };

export default async function Week({ params }: { params: Promise<{ id: string }> }) {
  const jar = await cookies();
  if (!verifyFamilyAccessToken(jar.get(FAMILY_ACCESS_COOKIE)?.value).allowed) return null;
  const student = parseStudentProfileCookie(jar.get(STUDENT_PROFILE_COOKIE)?.value).id;
  const subject = "/subjects/" + encodeURIComponent((await params).id);
  const root = subject + "/math/week/";
  const records = await history(student, "week");
  const days = week.map((d) => {
    const total = weeklyBank[d.id].length;
    return { ...d, total, ...dayProgress(records[d.id] ?? {}, total) };
  });
  const count = days.reduce((sum, d) => sum + d.count, 0);
  const total = days.reduce((sum, d) => sum + d.total, 0);
  const revisit = days.reduce((sum, d) => sum + d.revisit, 0);
  const next = days.find((d) => d.next !== undefined) ?? days.find((d) => d.revisit > 0);
  const test = records.day7 ?? {};
  const summary =
    weeklyBank.day7.every((_, i) => !!test[i]) &&
    skills.map((skill) => {
      const missed = skill.items.filter(
        (i) => evaluate(weeklyBank.day7[i], test[i].first, test[i].first, 1, null).outcome !== "right",
      );
      const review = skill.items.find((i) => test[i].outcome !== "right");
      return { ...skill, first: skill.items.length - missed.length, missed, review };
    });
  return (
    <main className={s.main}>
      <Link className={s.back} href={subject}>
        ← 数学首页
      </Link>
      <header className={s.hero}>
        <div className={s.kicker}>苏教版　·　六上数学　 /　每天 30–40 分钟</div>
        <h1>七天数学专项训练</h1>
        <p>
          每天 10 题，建议用 {dailyMinutes} 分钟。先在草稿纸上写出关键算式，再填写答案。最后留出 5
          分钟，讲清一道最容易出错的题。
        </p>
        <div className={s.stats}>
          <strong>
            已练 {count} / {total} 题
          </strong>
          <span>
            已练完 {days.filter((d) => d.count === d.total).length} 天　·　待自评或再练 {revisit} 题
          </span>
        </div>
        <progress value={count} max={total} aria-label="本周已练题数" />
        {next ? (
          <Link
            className={s.primary + " " + w.resume}
            prefetch={false}
            href={root + next.id + "?q=" + (next.start + 1)}
          >
            {next.next === undefined ? "订正" : count ? "继续" : "开始"}第 {days.indexOf(next) + 1} 天　·　第{" "}
            {next.start + 1} 题 →
          </Link>
        ) : (
          <p>七天练习已完成！看看下面的复测记录，挑出还想再练的题。</p>
        )}
      </header>
      {summary && (
        <section className={s.sheet} aria-label="综合复测报告">
          <div className={s.kicker}>
            第七天　 /　首次答对 {summary.reduce((n, r) => n + r.first, 0)} / 10 题
          </div>
          <h2>五项能力复测</h2>
          <p className={s.muted}>每项两道题，重练会保留第一次的结果。点题号可以回看解析。</p>
          <ul className={w.report}>
            {summary.map((r) => (
              <li key={r.name}>
                <div>
                  <strong>{r.name}</strong>　首次 {r.first}/2　
                  <span>{r.review === undefined ? (r.first === 2 ? "全部答对" : "已订正") : "待订正"}</span>
                </div>
                <div>
                  {r.items.map((i) => (
                    <Link key={i} prefetch={false} href={root + "day7?q=" + (i + 1)}>
                      第 {i + 1} 题{test[i].outcome !== "right" ? "（待订正）" : ""}
                    </Link>
                  ))}
                  {r.missed.map((i) => {
                    const [day, question] = revisitExamples[i];
                    return (
                      <Link
                        key={"practice" + i}
                        prefetch={false}
                        href={root + "day" + day + "?q=" + question}
                      >
                        同类练习 · 第 {day} 天第 {question} 题 →
                      </Link>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className={s.topline}>
        <h2>七天安排</h2>
        <span>按顺序练，也可以直接选一天</span>
      </div>
      <ol className={s.list}>
        {days.map((d, i) => {
          const url = root + d.id + "?q=";
          return (
            <li key={d.id}>
              <Link className={s.track} href={url + (d.start + 1)} prefetch={false}>
                <svg
                  viewBox="0 0 72 78"
                  aria-hidden="true"
                  stroke="#69482f"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="5" y="12" width="62" height="60" rx="10" fill="#fff9ef" />
                  <path
                    d="M5 30V22a10 10 0 0 1 10-10h42a10 10 0 0 1 10 10v8Z"
                    fill={d.count === d.total ? "#85c8b6" : i === 6 ? "#ffa784" : "#ffd07b"}
                  />
                  <path d="M20 6v13M52 6v13" strokeWidth="4" />
                  <text
                    x="36"
                    y="60"
                    fill="#523f2f"
                    textAnchor="middle"
                    stroke="none"
                    fontSize="27"
                    fontWeight="bold"
                  >
                    {i + 1}
                  </text>
                  {d.count === d.total && (
                    <g>
                      <circle cx="59" cy="62" r="11" fill="#186056" stroke="none" />
                      <path d="m54 62 4 4 6-8" stroke="white" />
                    </g>
                  )}
                </svg>
                <div>
                  <small>
                    第 {i + 1} 天　·　已练 {d.count} / {d.total} 题
                  </small>
                  <h3>{d.title}</h3>
                  <p>{d.task}</p>
                  <span className={s.example}>
                    {i < 6
                      ? "热身 5 分钟 · 重点 13 分钟 · 挑战 12 分钟 · 订正 5 分钟"
                      : "独立复测 30 分钟 · 回顾 5 分钟"}
                  </span>
                </div>
                <span className={s.arrow}>
                  {d.count === d.total ? (d.revisit ? "订正" : "回顾") : d.count ? "继续" : "开始"} →
                </span>
              </Link>
              {d.firstReview !== undefined && (
                <Link className={s.revisit} prefetch={false} href={url + (d.firstReview + 1)}>
                  待自评或再练 {d.revisit} 题　从第 {d.firstReview + 1} 题开始 →
                </Link>
              )}
              {d.id === "day7" && (
                <Link className={s.revisit} href={subject + "/math/final-exams/4"} prefetch={false}>
                  另有完整考试时间时，进入期末模拟四（50 题，进度独立） →
                </Link>
              )}
            </li>
          );
        })}
      </ol>
      <aside className={s.note}>
        每题提交后同步进度，草稿保存在当前浏览器。说理题请对照要点自评。第七天的复测题与正式试卷分开记录。
      </aside>
    </main>
  );
}
