import { notFound } from "next/navigation";
import { validSeries, validIndex, prefix, scope } from "@/lib/six-lower";
import { getBook, skills, getLegacyBook, legacySkills } from "@/server/six-lower/books";
import { listRecords, readRecord } from "@/server/six-lower/records";
import PaperForm from "../../../final-exams/[paper]/PaperForm";
import { access, bookEdition } from "../../access";
import Practice from "../../Practice";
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
  const edition = bookEdition(requested),
    legacy = edition === 1,
    getPaper = legacy ? getLegacyBook : getBook,
    directory = root + "/" + series,
    n = +book;
  if (series === "practice") {
    const records = (await listRecords(student, edition)).filter(
      (r) => r.series === series && r.book === n,
    );
    if (
      q !== undefined &&
      (typeof q !== "string" || !/^([1-9]\d?|100)$/.test(q))
    )
      notFound();
    const item = q
      ? +q
      : (records.find((r) => r.score === null)?.item ??
        Array.from({ length: 100 }, (_, i) => i + 1).find(
          (i) => !records.some((r) => r.item === i),
        ) ??
        records.find((r) => r.score === 0)?.item ??
        1);
    const paper = getPaper(series, n, item);
    const initial = await readRecord({ student, edition, series, book: n, item }, paper);
    return (
      <Practice
        legacy={legacy}
        student={student}
        root={root}
        n={n}
        item={item}
        records={records}
        skills={legacy ? legacySkills(n) : skills(n)}
        initial={initial}
        question={paper.questions[0]}
      />
    );
  }
  const paper = getPaper(series, n);
  const initial = await readRecord(
    { student, edition, series, book: n, item: 0 },
    paper,
  );
  return (
    <main className="final-exams exam-reader">
      <PaperForm
        lower={series}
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
          <p className="reader-spec">50 题 · 满分 100 分 · 建议 90 分钟</p>
        </header>
      </PaperForm>
    </main>
  );
}
