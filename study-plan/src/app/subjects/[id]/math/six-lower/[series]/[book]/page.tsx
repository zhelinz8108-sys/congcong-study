import { notFound } from "next/navigation";
import { validSeries, validIndex, prefix, scope } from "@/lib/six-lower";
import { skills, legacySkills, priorSkills } from "@/server/six-lower/books";
import { listRecords } from "@/server/six-lower/records";
import { resumeBook } from "@/server/six-lower/editions";
import EditionLinks from "../../../final-exams/[paper]/EditionLinks";
import PaperForm from "../../../final-exams/[paper]/PaperForm";
import { access, bookEdition } from "../../access";
import Practice from "../../Practice";
import Resume from "../../Resume";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; series: string; book: string }>;
  searchParams: Promise<{ q?: string; edition?: string }>;
}) {
  const { id, series, book } = await params,
    { student, root } = await access(id);
  if (!validSeries(series) || !validIndex(series, book)) notFound();
  const { q, edition: requested } = await searchParams;
  const selection = bookEdition(requested),
    legacy = selection === 1,
    directory = root + "/" + series,
    n = +book;
  if (selection === 4 && (series !== "final" || n < 7)) notFound();
  const records = series === "practice"
    ? (await listRecords(student, legacy ? 1 : undefined)).filter(
        (r) => r.series === series && r.book === n,
      )
    : [];
  if (series === "practice" && q !== undefined &&
      (typeof q !== "string" || !/^([1-9]\d?|100)$/.test(q))) notFound();
  const item = series !== "practice" ? 0 : q
    ? +q
    : (records.find((r) => r.score === null)?.item ??
      Array.from({ length: 100 }, (_, i) => i + 1).find(
        (i) => !records.some((r) => r.item === i),
      ) ??
      records.find((r) => r.score === 0)?.item ??
      1);
  const resumed = await resumeBook(
    { student, series, book: n, item }, selection,
  );
  const {paper,edition,initial,started,alternate,changed} = resumed;
  let content;
  if (series === "practice") {
    if (edition===4) notFound();
    const names = [...(legacy ? legacySkills(n) : skills(n))];
    if (!legacy && n === 5) {
      const old = priorSkills(n);
      for (const row of records) {
        if (row.edition === 2) names[row.item - 1] = old[row.item - 1];
      }
      names[item - 1] = (edition === 2 ? old : skills(n))[item - 1];
    }
    content = (
      <Practice
        edition={edition}
        student={student}
        root={root}
        n={n}
        item={item}
        records={records}
        skills={names}
        initial={initial}
        question={paper.questions[0]}
      />
    );
  } else {
    content = (
      <main className="final-exams exam-reader">
        <PaperForm
          lower={series}
          lowerEdition={edition}
          legacy={legacy}
          key={[student, series, n, edition].join(":")}
          number={n}
          student={student}
          questions={paper.questions}
          initial={initial}
          directory={directory}
        >
          <header className="exam-reader-title">
            <p className="reader-course">六年级下册数学 · {scope(series, n)}</p>
            <h1>{legacy && "原版 · "}{prefix(series, n)}</h1>
            <p className="reader-spec">50 题 · {edition===4 && "25 道选择题 · "}满分 100 分 · 建议 90 分钟</p>
            {"choices" in resumed && <EditionLinks lower base={directory+"/"+n} student={student} number={n} edition={edition} history={resumed.history ?? []}/>}
          </header>
        </PaperForm>
      </main>
    );
  }
  return changed && edition!==4 ? (
    <Resume
      key={[student, series, n, item, edition].join(":")}
      student={student}
      endpoint={`/api/math/six-lower/${series}/${n}` + (item ? "?item=" + item : "")}
      base={directory + "/" + n}
      item={item}
      edition={edition}
      started={started}
      alternate={alternate}
    >
      {content}
    </Resume>
  ) : content;
}
