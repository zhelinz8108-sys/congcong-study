import Image from "next/image";
import Link from "next/link";
import { AnnualKnowledgeLink } from "@/components/annual-knowledge-link";
import { countChineseTopics } from "@/lib/chinese-curriculum";

export default function ChineseLinks({ id }: { id: string }) {
  return (
    <div className="space-y-4">
      <Link
        href={`/subjects/${id}/chinese/term-review`}
        aria-label="六上语文期末总复习"
        prefetch={false}
        className="relative isolate flex min-h-40 items-center overflow-hidden rounded-3xl border border-orange-200 bg-amber-50 px-5 py-6 shadow-sm hover:border-orange-400"
      >
        <Image src="/chinese-term/cover.webp" width={2061} height={763} unoptimized loading="eager"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-[78%_center]" alt="" />
        <div className="absolute inset-0 -z-10 bg-linear-to-r from-[#fff4df] via-[#fff4dfde] via-40% to-transparent to-75%" />
        <div>
          <p className="text-sm font-bold tracking-widest text-orange-800">六年级上册 · 语文</p>
          <h2 className="my-2 text-3xl font-black text-stone-900">期末总复习</h2>
          <span className="inline-block rounded-xl bg-[#af4017] px-4 py-2 text-sm font-bold text-white">看图复习 →</span>
        </div>
      </Link>
      <Link
        href={`/subjects/${id}/chinese`}
        className="block rounded-2xl border border-rose-200 bg-white p-5 shadow-sm transition-colors hover:border-rose-300 hover:bg-rose-50"
        style={{ borderLeftWidth: 4, borderLeftColor: "var(--subject-accent)" }}
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-stone-900">语文学习体系</h2>
            <p className="mt-1 text-sm text-stone-400">
              小学一年级至初中三年级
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
        style={{ borderLeftWidth: 4, borderLeftColor: "var(--subject-accent)" }}
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-stone-900">六上同步练习</h2>
            <p className="mt-2 text-sm leading-6 text-stone-500">课内复习 · 句子专项 · 阅读训练 · 作文训练</p>
          </div>
          <span className="text-stone-400">→</span>
        </div>
      </Link>
    </div>
  );
}
