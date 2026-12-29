import Link from "next/link";
import { SubjectFrame } from "../../_home/subject-frame";
import { labels } from "@/lib/six-lower";
import { listRecords } from "@/server/six-lower/records";
import { access } from "./access";

const activities = [
  {
    series: "practice",
    description: "7 个专题，每个专题 100 题，含 15 道选做拓展。",
    total: "700 题",
    style: "border-l-[#bd731c] bg-white",
  },
  {
    series: "midterm",
    description: "按学习进度选前两单元、前三单元或全部新授内容。",
    total: "20 套",
    style: "border-l-[#167566] bg-[#f3faf6]",
  },
  {
    series: "final",
    description: "常规期末、综合提高和毕业冲刺，覆盖七大专题。",
    total: "20 套",
    style: "border-l-[#945a3d] bg-[#fffaf5]",
  },
] as const;

export default async function Home({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { root, student } = await access(id);
  const records = await listRecords(student);
  return (
    <SubjectFrame id={id} name="数学" mathTerm="lower">
      <section aria-label="六下数学" className="space-y-4">
        <Link
          href={root + "/review"}
          prefetch={false}
          className="block rounded-2xl border border-[#dfc9aa] border-l-4 border-l-[#a46c43] bg-[#fffaf1] p-5 shadow-sm hover:border-[#ba936c]"
        >
          <h2 className="text-xl font-bold">六下数学全册知识点总结</h2>
          <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
            <p className="text-stone-600">4 个新授单元 · 小学总复习 · 可下载打印</p>
            <span className="font-semibold text-[#87432a]">开始阅读 <span aria-hidden="true">→</span></span>
          </div>
        </Link>
        {activities.map(({ series, description, total, style }) => {
          const completed = records.filter((r) => r.series === series && r.score !== null).length;
          return (
            <Link
              key={series}
              href={root + "/" + series}
              prefetch={false}
              className={`block rounded-2xl border border-[#e8d8c8] border-l-4 p-5 shadow-sm transition-colors hover:bg-[#fff2e1] ${style}`}
            >
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-2xl font-bold">{labels[series]}</h2>
                <span aria-hidden="true" className="text-[#945a3d]">→</span>
              </div>
              <p className="mt-1 text-sm leading-6 text-stone-600">{description}</p>
              <p className="mt-1 text-sm font-semibold text-[#206256]">已完成 {completed} / {total}</p>
            </Link>
          );
        })}
      </section>
    </SubjectFrame>
  );
}
