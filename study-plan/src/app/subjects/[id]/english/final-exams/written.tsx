import Link from "next/link";
import { displayNumber, finalSet, letter, writtenCount } from "@/lib/english-finals";
import { assess, getPaper } from "@/server/english-finals/papers";
import { AnswerText, questionBank, ReviewLinks } from "./review-links";
import s from "./exams.module.css";

const numerals = "一 二 三 四 五 六 七 八 九 十 十一 十二 十三 十四 十五".split(" ");

// Explicit answer review for paper users only. This is a pure server-side
// assessment against the same key as a submission. No attempt is stored.
export function WrittenReview({ base, number }: { base: string; number: number }) {
  const paper = getPaper(number);
  const { marks } = assess(number, Array(writtenCount).fill(""));
  const set = finalSet(number);
  const url = base + "/final-exams/" + number;
  return <main className={s.page} data-written-paper={number}>
    <nav className={s.back}><Link href={base + "/final-exams?set=" + set}>← {set === "source" ? "原题卷目录" : "无听力卷目录"}</Link>
      <Link href={url}>回到题目 →</Link></nav>
    <header className={s.paperHead}>
      <p className={s.kicker}>译林六上 · 第 {displayNumber(number)} 卷　/　参考答案与解析</p>
      <h1>{paper.title}</h1>
      <p>{set === "source" ? "点每题下方的「查看原题」可翻到教辅原页。" : "点击每道题的知识点可回看例句和练习。"}</p>
    </header>
    <nav className={s.sections} aria-label="跳转到大题">
      {paper.sections.map(({ title }, i) => <a key={i} href={"#part-" + i}>{title}</a>)}
    </nav>
    {paper.sections.map((section, i) => {
      const { title, instruction, passage, questions } = section;
      const bank = questionBank(section);
      return <section key={i} id={"part-" + i} className={s.section}>
        <h3>{numerals[i]}、{title}<small>
          {questions.every(q => q.points === questions[0].points) && <>每题 {questions[0].points} 分，</>}
          共 {questions.reduce((sum, q) => sum + q.points, 0)} 分
        </small></h3>
        <p className={s.instruction}>{instruction}</p>
        {passage && <p className={s.passage} lang="en">{passage}</p>}
        {bank.length > 0 && <div className={s.bank}>{bank.map((entry, n) =>
          <p key={entry}><b>{letter(n)}.</b> {entry}</p>)}</div>}
        {questions.map(({ id, stem, options }) => {
          const mark = marks[id - 1];
          return <div key={id} className={s.item}>
            <p className={s.stem}><b>{id}.</b><span>{stem}</span></p>
            <div className={s.explain} data-written-key={id}>
              <strong lang="en"><AnswerText mark={mark} options={options} /></strong>
              <p>{mark.why}</p>
              <ReviewLinks mark={mark} base={base} />
            </div>
          </div>;
        })}
      </section>;
    })}
    <nav className={s.back}><Link href={url}>← 回到题目</Link></nav>
  </main>;
}
