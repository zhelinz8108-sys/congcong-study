import { notFound } from "next/navigation";
import Link from "next/link";
import {
  scope,
  sections,
  prefix,
  validIndex,
  validSeries,
} from "@/lib/six-lower";
import { finalExamGroups } from "@/lib/math-final-exams";
import { getBook } from "@/server/six-lower/books";
import { readRecord } from "@/server/six-lower/records";
import { access } from "../../../access";
import Print from "../../../Print";

export default async function Printable({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; series: string; book: string }>;
  searchParams: Promise<{ answers?: string }>;
}) {
  const { id, series, book } = await params,
    { root, student } = await access(id);
  if (
    !validSeries(series) ||
    series === "practice" ||
    !validIndex(series, book)
  )
    notFound();
  const n = +book,
    answers = (await searchParams).answers === "1";
  const paper = getBook(series, n);
  if (
    answers &&
    !(await readRecord({ student, series, book: n, item: 0 }, paper))
      .submittedAt
  )
    notFound();
  return (
    <main className="final-exams lower lower-paper">
      <nav className="exam-breadcrumb">
        <Link href={root + "/" + series + "/" + n}>← 在线试卷</Link>
        <Print />
      </nav>
      <h1>
        六下数学 · {prefix(series, n)} · {answers ? "答案解析" : "学生卷"}
      </h1>
      <p>{scope(series, n)}　90 分钟　50 题，每题 2 分　圆周率取 3.14</p>
      {!answers && (
        <p>姓名 ____________　日期 ____________　成绩 ______ / 100</p>
      )}
      {finalExamGroups.map(([a, b], j) => (
        <section key={a}>
          <h2>
            {"一二三四五六"[j]}、{sections[j]}（{2 * (b - a)} 分）
          </h2>
          {paper.questions.slice(a, b).map((q, k) => {
            const key = paper.keys[a + k],
              figure = answers ? key.figure : q.figure;
            return (
              <article key={k}>
                <strong>
                  {a + k + 1}.　{answers ? key.answer : q.stem}
                </strong>
                {figure && (
                  <figure dangerouslySetInnerHTML={{ __html: figure }} />
                )}
                {answers ? (
                  <p>{key.explanation}</p>
                ) : (
                  q.fields.map((f) => (
                    <div key={f.id}>
                      {f.options
                        ? f.options.map((o) => (
                            <span key={o.value}>
                              {o.value}. {o.html}　　
                            </span>
                          ))
                        : f.label + " ________ " + (f.unit ?? "")}
                    </div>
                  ))
                )}
                {!answers && a + k >= 26 && <div className="lower-work" />}
              </article>
            );
          })}
        </section>
      ))}
    </main>
  );
}
