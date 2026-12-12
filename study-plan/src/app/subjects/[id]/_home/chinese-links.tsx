import Link from "next/link";
import { AnnualKnowledgeLink } from "@/components/annual-knowledge-link";
import { countChineseTopics } from "@/lib/chinese-curriculum";
import type { Subject } from "@/lib/types";

export default function ChineseLinks({ id, subject }: { id: string; subject: Subject }) {
  return (
    <div className="space-y-4">
      <Link
        href={`/subjects/${id}/chinese`}
        className="block rounded-2xl border border-rose-200 bg-white p-5 shadow-sm transition-colors hover:border-rose-300 hover:bg-rose-50"
        style={{ borderLeftWidth: 4, borderLeftColor: subject.color }}
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-stone-900">语文学习体系</h2>
            <p className="mt-1 text-sm text-stone-400">
              小学 6 个年级 · 初中 3 个年级 · 基础 / 阅读 / 古诗文 / 作文 / 朗读
            </p>
            <p className="mt-3 text-sm leading-6 text-stone-500">
              按能力板块进入，不在首页展开细节；点击后查看完整学习地图。
            </p>
          </div>
          <span className="text-stone-400">→</span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {["基础积累", "阅读理解", "古诗文", "作文训练", "朗读背诵"].map((label) => (
            <span
              key={label}
              className="rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700"
            >
              {label}
            </span>
          ))}
          <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold text-stone-500">
            {countChineseTopics()} 个主题
          </span>
        </div>
      </Link>
      <AnnualKnowledgeLink subjectId={id} subject="chinese" />
      <Link
        href={`/subjects/${id}/chinese/six`}
        className="block rounded-lg border border-rose-200 bg-white p-5 shadow-sm transition-colors hover:border-rose-300 hover:bg-rose-50"
        style={{ borderLeftWidth: 4, borderLeftColor: subject.color }}
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-stone-900">六上</h2>
            <p className="mt-2 text-sm leading-6 text-stone-500">课内复习 · 句子专项 · 阅读训练 · 作文训练</p>
          </div>
          <span className="text-stone-400">→</span>
        </div>
      </Link>
    </div>
  );
}
