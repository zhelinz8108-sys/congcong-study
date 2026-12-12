import Image from "next/image";
import Link from "next/link";
import { GradeSixReview } from "@/components/grade-six-review";
import type { Subject } from "@/lib/types";

export function EnglishLinks({ id }: { id: string }) {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <GradeSixReview subject="english" href={`/subjects/${id}/english/atlas`} />
        <Link
          href={`/subjects/${id}/english/six`}
          className="mt-5 flex items-center justify-between gap-3 rounded-lg border-2 border-emerald-200 bg-white px-5 py-5 text-emerald-900 transition-colors hover:bg-emerald-50"
        >
          <div>
            <h2 className="text-2xl font-bold">六上</h2>
            <p className="mt-1 text-sm text-emerald-700">六年级上册 · Unit 1–8</p>
          </div>
          <span aria-hidden="true">→</span>
        </Link>
        <Link
          href={`/subjects/${id}/english/six-grammar`}
          className="mt-4 flex items-center justify-between gap-3 rounded-lg border-2 border-cyan-200 bg-cyan-50 px-5 py-5 text-cyan-950 transition-colors hover:bg-cyan-100"
        >
          <div>
            <h2 className="text-2xl font-bold">六年级语法</h2>
            <p className="mt-1 text-sm text-cyan-800">人教 PEP 六上 · Unit 1–6 · 12 个语法点与专项练习</p>
          </div>
          <span aria-hidden="true">→</span>
        </Link>
        <Link href={`/subjects/${id}/english/extension-practice`} className="mt-4 flex items-center justify-between gap-3 rounded-lg border-2 border-teal-200 bg-teal-50 px-5 py-5 text-teal-900 transition-colors hover:bg-teal-100">
          <div><h2 className="text-2xl font-bold">拓展练习</h2><p className="mt-1 text-sm">六上 Unit 1–8 · 每单元 150 题 · 选择与填空 · 提交后看解析</p></div><span aria-hidden="true">→</span>
        </Link>
      </div>

      <div className="flex-1 space-y-4">
        <div className="bg-white rounded-2xl border border-emerald-200 overflow-hidden">
          <Link
            href={`/subjects/${id}/vocab`}
            className="px-4 py-3 bg-emerald-50 flex items-center justify-between cursor-pointer hover:bg-emerald-100 transition-colors block"
          >
            <div className="flex items-center gap-2">
              <span className="text-lg font-semibold text-emerald-800 whitespace-nowrap">📝 单词学习</span>
            </div>
            <span className="text-stone-400 text-sm">→</span>
          </Link>
        </div>

        <Link
          href={`/subjects/${id}/english/grammar`}
          className="flex items-center justify-between rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-lg font-semibold text-amber-900 transition-colors hover:bg-amber-100 focus-visible:outline-2"
        >
          <span className="flex items-center gap-2"><span aria-hidden="true">📖</span>语法</span>
          <span aria-hidden="true" className="text-sm font-normal text-stone-400">→</span>
        </Link>

        <Link
          href={`/subjects/${id}/english/six-knowledge`}
          prefetch={false}
          className="flex items-center gap-3 overflow-hidden rounded-2xl border border-teal-200 bg-white text-teal-900 transition-colors hover:bg-teal-50"
        >
          <Image unoptimized src="/english-knowledge/cover.webp" alt="" width={1540} height={593} loading="eager"
            className="h-24 w-[30%] shrink-0 object-cover object-[73%_center]" />
          <div className="flex-1 py-3">
            <h2 className="text-xl font-bold">六上知识点</h2>
            <p className="mt-1 text-sm text-teal-800">单元图解 · 语音语法 · 课标词表</p>
          </div>
          <span className="pr-4" aria-hidden="true">→</span>
        </Link>
      </div>
    </div>
  );
}

export function MathLinks({ id, subject }: { id: string; subject: Subject }) {
  return (
    <div className="space-y-4">
      <GradeSixReview subject="math" href={`/subjects/${id}/math/atlas`} />
      <Link
        href={`/subjects/${id}/math/problem-bank`}
        className="block rounded-2xl border border-blue-200 bg-white p-5 shadow-sm transition-colors hover:border-blue-300 hover:bg-blue-50"
        style={{ borderLeftWidth: 4, borderLeftColor: subject.color }}
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-stone-900">题库</h2>
            <p className="mt-1 text-sm text-stone-400">
              六上 · 章节专项 · 综合练习 · 由易到难
            </p>
          </div>
          <span className="text-stone-400">→</span>
        </div>
      </Link>
      <Link href={`/subjects/${id}/math/extension-bank`} className="block rounded-2xl border border-amber-200 bg-amber-50/60 p-5 shadow-sm transition-colors hover:bg-amber-100/60" style={{ borderLeftWidth: 4, borderLeftColor: '#b87835' }}>
        <div className="flex items-center justify-between gap-4"><div><h2 className="text-2xl font-bold text-stone-900">拓展题库</h2><p className="mt-1 text-sm leading-6 text-stone-500">六上 8 个章节 · 每章 100 题 · 选择与填空 · 提交后看解析</p></div><span aria-hidden="true" className="text-amber-600">→</span></div>
      </Link>
      <Link href={`/subjects/${id}/math/final-exams`} className="block rounded-2xl border border-[#e1cdbb] border-l-4 border-l-[#945a3d] bg-[#fffaf5] p-5 shadow-sm transition-colors hover:bg-[#fbf1e7]">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-stone-900">期末模拟</h2>
            <p className="mt-1 text-sm leading-6 text-stone-600">六上数学 · 10 份试卷 · 每卷 50 题 · 整卷提交后看成绩和解析</p>
          </div>
          <span aria-hidden="true" className="text-[#945a3d]">→</span>
        </div>
      </Link>
    </div>
  );
}
