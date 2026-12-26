import Link from "next/link";
import { catalogue } from "@/lib/english-term/detail/catalogue";
import written from "@/server/english-finals/written.json";
import s from "./exams.module.css";

const { papers, names, instructions, guides } = written;
const media = "/api/english/final-exams/media/written-";
const numerals = "一二三四五六七";
const writtenSet = "/final-exams?set=written";

export function WrittenDirectory({ base }: { base: string }) {
  return <>
    <p className={s.note}>每卷覆盖八个单元。打印后手写，或看屏幕在纸上作答。第 1–30 题共 75 分，重点练语法和整句表达。做完再打开解析，按评分细则批改。</p>
    <div className={s.pack}>
      <a href={media + "student.pdf"} download>下载学生卷 <small>60 页</small> ↓</a>
      <a href={media + "answers.pdf"} download>下载教师解析 <small>40 页</small> ↓</a>
    </div>
    <div className={s.library}>
      {papers.map(({ number, title, focus }) => <article key={number} className={s.writtenEntry}>
        <Link prefetch={false} href={base + "/final-exams/" + number}>
          <span className={s.index}>{number}</span>
          <div><h2>{title}</h2><p>{focus}</p></div><b aria-hidden="true">→</b>
        </Link>
        <a href={media + number + ".pdf"} download>下载第 {number} 卷 <small>6 页</small> ↓</a>
      </article>)}
    </div>
    <p className={s.note}>依据本站 2026 秋译林六上教材知识点原创。题量与分值由本站设计。</p>
  </>;
}

function Lesson({ base, refId }: { base: string; refId: string }) {
  const [unit, n] = refId.split(".").map(Number);
  return <Link prefetch={false} href={base + "/term-review/" + unit + "?point=" + n}>
    Unit {unit} · {catalogue[unit - 1].points[n - 1].title} →
  </Link>;
}

export function WrittenPaper({ base, number, review }: { base: string; number: number; review: boolean }) {
  const paper = papers[number - 11];
  const url = base + "/final-exams/" + number;
  const toggle = review ? url : url + "?review=1";
  const writing = paper.writing;
  return <main className={s.page} data-written-paper={number}>
    <nav className={s.back}><Link href={base + writtenSet}>← 手写卷目录</Link>
      <a href={media + number + ".pdf"} download>下载学生卷 · A4 六页 ↓</a></nav>
    <header className={s.paperHead}>
      <p className={s.kicker}>译林六上 · 第 {number} 卷　/　{review ? "参考答案与评分细则" : "语法强化 · 全手写"}</p>
      <h1>{paper.title}</h1>
      <p>{review ? "整句题允许意思相同、符合题目要求的其他正确写法。点击知识点可回看例句和练习。" :
        "60 分钟 · 100 分。请在纸上写好题号和答案。改错、改写、翻译和阅读题都要写完整句子。"}</p>
    </header>
    <nav className={s.sections} aria-label="跳转到大题">
      {names.map((name, i) => <a key={name} href={"#part-" + i}>{name}</a>)}
    </nav>
    {paper.sections.map(({ passage, items }, i) => {
      const value = i < 2 ? 2 : 3;
      return <section key={i} id={"part-" + i} className={s.section}>
        <h3>{numerals[i]}、{names[i]}<small>每题 {value} 分，共 {value * items.length} 分</small></h3>
        <p className={s.instruction}>{instructions[i]}</p>
        {review && <p className={s.rubric}>{guides[i]}</p>}
        {passage && <p className={s.passage} lang="en">{passage}</p>}
        {items.map(({ id, stem, answer, why, ref }) => <div key={id} className={s.item} data-written-item={id}>
          <p className={s.stem}><b>{id}.</b><span>{stem}</span></p>
          {review ? <div className={s.explain} data-written-key={id}>
            <strong lang="en">{answer}</strong><p>{why}</p><Lesson refId={ref} base={base} />
          </div> : <div className={s.print}><hr />{i > 1 && <hr />}</div>}
        </div>)}
      </section>;
    })}
    <section id="part-6" className={s.section}>
      <h3>七、{names[6]}<small>10 分</small></h3>
      <p className={s.instruction}>{instructions[6]}</p>
      <p className={s.stem}><b>36.</b>{writing.task}</p>
      <ol className={s.goals}>{writing.targets.map(t => <li key={t}>{t}</li>)}</ol>
      {review ? <>
        <p className={s.rubric}>{guides[6]}</p>
        <h3>参考范文</h3><p className={s.passage} lang="en">{writing.model}</p>
        <p>{writing.tip}</p>
      </> : <div className={s.print}>{Array.from({ length: 14 }, (_, i) => <hr key={i} />)}</div>}
    </section>
    <nav className={s.back}>
      <Link href={base + writtenSet}>← 手写卷目录</Link>
      <Link prefetch={false} className={s.primary} href={toggle}>{review ? "回到题目" : "写完了，看解析与评分细则"} →</Link>
    </nav>
  </main>;
}
