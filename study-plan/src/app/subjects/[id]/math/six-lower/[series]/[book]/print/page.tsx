import { notFound } from "next/navigation";
import Link from "next/link";
import {
  scope,
  sections,
  prefix,
  validIndex,
  validSeries,
} from "@/lib/six-lower";
import { examGroupsFor, formatChoiceFractions } from "@/lib/math-final-exams";
import { resumeBook } from "@/server/six-lower/editions";
import { access, bookEdition } from "../../../access";
import Print from "../../../Print";

export default async function Printable({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; series: string; book: string }>;
  searchParams: Promise<{ answers?: string; edition?: string }>;
}) {
  const { id, series, book } = await params,
    { root, student } = await access(id);
  if (
    !validSeries(series) ||
    series === "practice" ||
    !validIndex(series, book)
  )
    notFound();
  const query = await searchParams;
  const n = +book, answers = query.answers === "1";
  if (query.edition === "4" && (series !== "final" || n < 7)) notFound();
  const { paper, initial, edition } = await resumeBook(
    { student, series, book: n, item: 0 }, bookEdition(query.edition),
  );
  const legacy = edition === 1;
  if (answers && !initial.submittedAt) notFound();
  const back = legacy || series === "final" ? "?edition=" + edition : "";
  return (
    <main className="final-exams lower lower-paper">
      <nav className="exam-breadcrumb">
        <Link href={root + "/" + series + "/" + n + back}>← 在线试卷</Link>
        <Print />
      </nav>
      <h1>
        六下数学 · {legacy && "原版 · "}{prefix(series, n)} · {answers ? "答案解析" : "学生卷"}
      </h1>
      <p>{scope(series, n)}　90 分钟　50 题，每题 2 分　圆周率取 3.14</p>
      {!answers && (
        <p>姓名 ____________　日期 ____________　成绩 ______ / 100</p>
      )}
      {examGroupsFor(paper.questions).map(([a, b], j) => (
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
                  {a + k + 1}.　<span dangerouslySetInnerHTML={{__html:answers ? key.answer : q.stem}}/>
                </strong>
                {!answers && q.choiceHint && <p>{q.choiceHint}</p>}
                {figure && (
                  <figure dangerouslySetInnerHTML={{ __html: figure }} />
                )}
                {answers ? (
                  <p dangerouslySetInnerHTML={{__html:key.explanation}}/>
                ) : (
                  q.fields.map((f) => (
                    <div key={f.id}>
                      {f.options
                        ? f.options.map((o) => (
                            <span key={o.value}>
                              {o.value}. <span dangerouslySetInnerHTML={{__html:edition===4 ? formatChoiceFractions(o.html) : o.html}}/>　　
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
