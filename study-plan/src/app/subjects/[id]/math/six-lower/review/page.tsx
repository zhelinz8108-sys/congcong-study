import Link from "next/link";
import { lessons, checks } from "@/server/six-lower/review";
import { topics, topicNumber } from "@/lib/six-lower";
import { access } from "../access";
import { ExamFigure } from "../../final-exams/[paper]/PaperForm";
export const metadata = { title: "六下数学全册知识点总结" };
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { root } = await access((await params).id);
  return (
    <main className="final-exams lower-review">
      <nav className="lower-review-nav">
        <Link href={root}>← 六下数学</Link>
        <a href="#index">目录 ↑</a>
        <a href="/api/math/six-lower/review" download>
          下载 PDF ↓
        </a>
      </nav>
      <h1 id="index">六下数学全册知识点总结</h1>
      <p>苏教版　·　四个新授单元与小学总复习</p>
      <p>
        先看例题，试着自己说出第一步，再对照下面的解法。图形的尺寸以题中标注为准，圆周率取
        3.14。
      </p>
      <div className="lower-index">
        {topics.map((t, i) => (
          <a key={t} href={"#t" + (i + 1)}>
            {topicNumber(i + 1)}　{t}
            <small>
              {lessons[i].map((l) => l[0].replace("实践 · ", "")).join("　/　")}
            </small>
          </a>
        ))}
      </div>
      {lessons.map((notes, i) => (
        <section id={"t" + (i + 1)} key={i}>
          <h2>
            {topicNumber(i + 1)}　{topics[i]}
          </h2>
          {notes.map(([name, idea, example, reason, tip, figure], j) => (
            <article key={name}>
              <h3>
                {i + 1}.{j + 1}　{name}
              </h3>
              <p>{idea}</p>
              <div className="lower-example">
                <p>
                  <b>例题　</b>
                  {example}
                </p>
                {figure && <ExamFigure html={figure} zoom />}
                <p>
                  <b className="lower-rule">解法　</b>
                  {reason}
                </p>
              </div>
              <p className="lower-tip">
                <b>提醒　</b>
                {tip}
              </p>
            </article>
          ))}
          <div className="lower-check">
            <p>
              <b>试一试　</b>
              {checks[i][0]}
            </p>
            <details>
              <summary>展开自测解析</summary>
              <p>{checks[i][1]}</p>
            </details>
          </div>
          <footer>
            <Link href={root + "/practice/" + (i + 1)} prefetch={false}>
              练习本专题 →
            </Link>
            <a href="#index">回到目录 ↑</a>
          </footer>
        </section>
      ))}
      <section className="print-answers">
        <h2>自测参考解析</h2>
        {checks.map(([q, a], i) => (
          <article key={q}>
            <b>
              {i + 1}.　{q}
            </b>
            <p>{a}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
