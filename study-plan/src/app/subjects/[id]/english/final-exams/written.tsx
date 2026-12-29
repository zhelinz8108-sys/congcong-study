import Link from "next/link";
import { letter } from "@/lib/english-finals";
import { catalogue } from "@/lib/english-term/detail/catalogue";
import sprintBank from "@/server/english-finals/sprint.json";
import written from "@/server/english-finals/written.json";
import s from "./exams.module.css";

const numerals = "一二三四五六七八";

export function WrittenReview({ base, number }: { base: string; number: number }) {
  const { papers, names, instructions, points } = number > 30 ? sprintBank : written;
  const paper = papers[number - (number > 30 ? 31 : 11)];
  const url = base + "/final-exams/" + number;
  return <main className={s.page} data-written-paper={number}>
    <nav className={s.back}><Link href={base + "/final-exams?set=" + (number > 30 ? "sprint" : number > 20 ? "advanced" : "written")}>← 无听力卷目录</Link>
      <Link href={url}>回到题目 →</Link></nav>
    <header className={s.paperHead}>
      <p className={s.kicker}>译林六上 · 第 {number} 卷　/　参考答案与解析</p>
      <h1>{paper.title}</h1>
      <p>点击每道题的知识点可回看例句和练习。</p>
    </header>
    <nav className={s.sections} aria-label="跳转到大题">
      {names.map((name, i) => <a key={name} href={"#part-" + i}>{name}</a>)}
    </nav>
    {paper.sections.map(({ passage, items }, i) =>
      <section key={i} id={"part-" + i} className={s.section}>
        <h3>{numerals[i]}、{names[i]}<small>每题 {points[i]} 分，共 {points[i] * items.length} 分</small></h3>
        <p className={s.instruction}>{instructions[i]}</p>
        {passage && <p className={s.passage} lang="en">{passage}</p>}
        {items.map(item => {
          const { id, stem, answer, why, ref, options } = item;
          const refs = "also" in item && typeof item.also === "string" && item.also ? [ref, item.also] : [ref];
          return <div key={id} className={s.item}>
            <p className={s.stem}><b>{id}.</b><span>{stem}</span></p>
            <div className={s.explain} data-written-key={id}>
              <strong lang="en">{options.length ? letter(options.indexOf(answer)) + ". " : ""}{answer}</strong>
              <p>{why}</p>
              {refs.map(point => {
                const [unit, n] = point.split(".").map(Number);
                return <div key={point}><Link prefetch={false} href={base + "/term-review/" + unit + "?point=" + n}>
                  Unit {unit} · {catalogue[unit - 1].points[n - 1].title} →
                </Link></div>;
              })}
            </div>
          </div>;
        })}
      </section>)}
    <nav className={s.back}><Link href={url}>← 回到题目</Link></nav>
  </main>;
}
