import Link from "next/link";
import { cookies } from "next/headers";
import {
  FAMILY_ACCESS_COOKIE,
  STUDENT_PROFILE_COOKIE,
  parseStudentProfileCookie,
  verifyFamilyAccessToken,
} from "@/lib/family-access";
import { needsWork, tracks } from "@/lib/math-thinking";
import { bank } from "@/server/math-thinking/bank";
import { history } from "@/server/math-thinking/progress";
import s from "./thinking.module.css";

export const metadata = { title: "数学思维拔高与易错题专项 · 六上数学" };
export const viewport = { width: "device-width", initialScale: 1, maximumScale: 5 };

function Badge({ index }: { index: number }) {
  return (
    <svg
      viewBox="0 0 80 80"
      aria-hidden="true"
      fill="none"
      stroke="#574132"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="1" y="1" width="78" height="78" rx="20" stroke="none" fill={index % 2 ? "#edf4eb" : "#fff1d9"} />
      {
        [
          <g key="open">
            <path fill="#ffca62" d="M31 52c-1-9-11-10-11-22a20 19 0 0 1 40 0c0 12-10 13-11 22Z" />
            <path d="m40 51-6-21 6 6 6-6-6 21M13 24l-5-2m59 2 5-2M17 46l-5 4m52-4 5 4" />
            <path fill="#91c8b9" d="M30 52h20v9l-6 6h-8l-6-6z" />
            <path d="M31 58h18" />
          </g>,
          <g key="reason">
            <path fill="#84bcad" d="M42 32h17q10 0 10 10v12q0 9-9 9v8L47 63H32q-9 0-9-10v-9Z" />
            <path fill="#fffdf4" d="M23 13h22q12 0 12 12v12q0 11-12 11H32L19 59V48q-9 0-9-11V25Q10 13 23 13Z" />
            <path d="m23 31 7 7 14-15" stroke="#bf521b" strokeWidth="4" />
          </g>,
          <g key="geometry">
            <circle cx="32" cy="37" r="23" fill="#f5b361" />
            <path d="M23 62V15l46 47Z" fill="#addbcf" fillOpacity=".86" />
            <path d="M31 54V34l19 20Z" fill="#fffefa" />
            <path d="M35 62v-4m9 4v-4m9 4v-4" />
          </g>,
          <g key="transfer">
            <rect x="10" y="15" width="24" height="24" rx="5" fill="#ffd37b" />
            <path d="M46 26h12a6 6 0 0 1 6 6v9m-6-6 6 6 6-6M34 58H22a6 6 0 0 1-6-6v-5m-6 6 6-6 6 6" />
            <circle cx="53" cy="57" r="13" fill="#7ebbaf" />
            <path d="M16 27h12m-6-6v12m25 9" />
          </g>,
          <g key="traps">
            <path d="m48 49 17 17" strokeWidth="10" />
            <path d="m48 49 17 17" stroke="#f1ae68" strokeWidth="5" />
            <circle cx="34" cy="34" r="23" fill="#91ccbe" />
            <circle cx="34" cy="34" r="17" fill="#fffefa" />
            <path d="M34 24v12m0 7v.2" strokeWidth="4" stroke="#aa461a" />
          </g>,
        ][index]
      }
    </svg>
  );
}

export default async function ThinkingPage({ params }: { params: Promise<{ id: string }> }) {
  const jar = await cookies();
  if (!verifyFamilyAccessToken(jar.get(FAMILY_ACCESS_COOKIE)?.value).allowed) return null;
  const subject = "/subjects/" + encodeURIComponent((await params).id);
  const records = await history(parseStudentProfileCookie(jar.get(STUDENT_PROFILE_COOKIE)?.value).id);
  const all = Object.values(records).flatMap((t) => Object.values(t));
  const total = tracks.reduce((n, t) => n + bank[t.id].length, 0);
  return (
    <main className={s.main}>
      <Link className={s.back} href={subject}>
        ← 数学首页
      </Link>
      <header className={s.hero}>
        <div className={s.kicker}>苏教版　·　六年级上册</div>
        <h1>数学思维拔高与易错题专项</h1>
        <p>先试着独立解题。遇到困难可以看提示，提交后再对照步骤，找出最容易出错的地方。</p>
        <div className={s.stats}>
          <strong>
            已练 {all.length} / {total} 题
          </strong>
          <span>
            待自评 {all.filter((a) => a.outcome === "pending").length}　再练{" "}
            {all.filter((a) => a.outcome === "review").length}
          </span>
        </div>
        <progress value={all.length} max={total} aria-label="已练题数" />
      </header>
      <div className={s.topline}>
        <h2>五个专项</h2>
        <span>每项 20 题 · 由易到难</span>
      </div>
      <ol className={s.list}>
        {tracks.map((t, i) => {
          const rows = records[t.id] ?? {};
          const count = Object.keys(rows).length;
          const revisit = bank[t.id].findIndex((_, j) => needsWork(rows[j]?.outcome));
          const start = bank[t.id].findIndex((_, j) => !rows[j]);
          const url = subject + "/math/thinking/" + t.id;
          return (
            <li key={t.id}>
              <Link className={s.track} href={url + "?q=" + ((start < 0 ? 0 : start) + 1)} prefetch={false}>
                <Badge index={i} />
                <div>
                  <small>
                    专项 0{i + 1}　 ·　已练 {count} / 20
                  </small>
                  <h3>{t.title}</h3>
                  <p>{t.description}</p>
                  <span className={s.example}>{t.sample}</span>
                </div>
                <span className={s.arrow}>{count === 20 ? "回顾" : count ? "继续" : "开始"} →</span>
              </Link>
              {revisit >= 0 && (
                <Link className={s.revisit} href={url + "?q=" + (revisit + 1)} prefetch={false}>
                  查看待自评和再练题（{Object.values(rows).filter((a) => needsWork(a.outcome)).length}） →
                </Link>
              )}
            </li>
          );
        })}
      </ol>
      <aside className={s.note}>
        开放题允许多种解法。写下理由后，按解析里的要点自评。重练后仍能看到自己的第一次作答。
      </aside>
    </main>
  );
}
