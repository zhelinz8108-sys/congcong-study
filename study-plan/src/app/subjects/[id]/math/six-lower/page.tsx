import Link from "next/link";
import { access } from "./access";
import { listRecords } from "@/server/six-lower/records";
import { labels } from "@/lib/six-lower";

export default async function Home({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params,
    { root, student } = await access(id);
  const records = await listRecords(student);
  const cards = [
    [
      "review",
      "全册知识点总结",
      "四个新授单元和小学总复习，配图、例题、易错点与自测。",
      "开始阅读",
    ],
    [
      "practice",
      labels.practice,
      "7 个专题，每个专题 100 题，含 15 道选做拓展。",
      "选专题",
    ],
    [
      "midterm",
      labels.midterm,
      "20 套，按学校进度选前两单元、前三单元或全部新授内容。",
      "选期中卷",
    ],
    [
      "final",
      labels.final,
      "20 套，从常规期末到毕业冲刺，覆盖七大专题。",
      "选期末卷",
    ],
  ];
  return (
    <main className="final-exams lower">
      <nav className="exam-breadcrumb">
        <Link href={"/subjects/" + id}>← 数学首页</Link>
      </nav>
      <header className="exam-cover">
        <div className="exam-cover-art" />
        <div className="exam-cover-content">
          <p className="exam-course">
            <i />
            苏教版 · 六年级下册
          </p>
          <h1>六下数学</h1>
          <p>全册图解　/　700 道练习　/　40 套试卷</p>
        </div>
      </header>
      <section aria-label="学习内容">
        {cards.map(([slug, name, desc, cta], i) => {
          const done = records.filter(
            (r) => r.series === slug && r.score !== null,
          ).length;
          return (
            <Link
              className="lower-card"
              prefetch={false}
              href={root + "/" + slug}
              key={slug}
            >
              <small>
                0{i + 1}　
                {slug === "review"
                  ? "可下载打印"
                  : `已完成 ${done} / ${i === 1 ? "700 题" : "20 套"}`}
              </small>
              <h2>{name}</h2>
              <p>{desc}</p>
              <strong>{cta} →</strong>
            </Link>
          );
        })}
      </section>
    </main>
  );
}
