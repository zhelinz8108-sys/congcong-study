import Link from "next/link";
import { notFound } from "next/navigation";
import { access } from "../access";
import { listRecords } from "@/server/six-lower/records";
import { labels, validSeries } from "@/lib/six-lower";
import Directory from "../Directory";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string; series: string }>;
}) {
  const { id, series } = await params,
    { root, student } = await access(id);
  if (!validSeries(series)) notFound();
  const [records, previous] = await Promise.all([
    listRecords(student),
    listRecords(student, 1),
  ]);
  return (
    <main className="final-exams lower">
      <nav className="exam-breadcrumb">
        <Link href={root}>← 六下数学</Link>
      </nav>
      <header className="exam-cover">
        <div className="exam-cover-art" />
        <div className="exam-cover-content">
          <p className="exam-course">
            <i />
            苏教版 · 六年级下册
          </p>
          <h1>{labels[series]}</h1>
          <p>
            {series === "practice"
              ? "7 个专题 · 由浅入深 · 提交后看解析"
              : "20 套 · 每卷 50 题 · 满分 100 分" + (series === "final" ? " · 第 7 套起新版含 25 道选择题" : "")}
          </p>
        </div>
      </header>
      <Directory
        series={series}
        root={root}
        student={student}
        records={records.filter((r) => r.series === series)}
        previous={previous.filter((r) => r.series === series)}
      />
    </main>
  );
}
