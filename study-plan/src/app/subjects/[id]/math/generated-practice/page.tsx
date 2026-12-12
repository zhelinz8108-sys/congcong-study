"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { MathText } from "@/components/math-text";
import type { MathGeneratedDifficulty, MathGeneratedUnit } from "@/lib/math-generated-practice";
import { finishPracticeRound } from "@/lib/practice-round";
import publicMeta from "@/data/math-generated-meta.public.json";
import { UnitReviewPanel } from "./unit-review-panel";

const PracticeSession = dynamic(() => import("./practice-session").then(module => module.PracticeSession), {
  loading: () => <p role="status" className="py-16 text-center text-neutral-600">正在准备练习…</p>,
});

const MATH_GENERATED_UNITS = publicMeta.units as MathGeneratedUnit[];
const MATH_GENERATED_DIFFICULTIES = publicMeta.difficulties as { key: MathGeneratedDifficulty; label: string; desc: string; offset: number }[];
const PDF_MATH_SOURCE_SUMMARY = publicMeta.source;
const getGeneratedUnitTotal = () => 300;
const difficultyTone: Record<MathGeneratedDifficulty, string> = {
  medium: "border-emerald-200 bg-emerald-50 text-emerald-700",
  hard: "border-amber-200 bg-amber-50 text-amber-700",
  super: "border-rose-200 bg-rose-50 text-rose-700",
};

type Selection = { unit: MathGeneratedUnit; difficulty: typeof MATH_GENERATED_DIFFICULTIES[number] };

export default function GeneratedMathPracticePage() {
  const { id } = useParams<{ id: string }>();
  const [selection, setSelection] = useState<Selection | null>(null);
  const [openReviewUnitId, setOpenReviewUnitId] = useState(MATH_GENERATED_UNITS[0].id);

  if (selection) {
    const { unit, difficulty } = selection;
    return <PracticeSession
      key={`${id}:${unit.id}:${difficulty.key}`}
      selectedUnit={unit}
      difficulty={difficulty.key}
      difficultyLabel={difficulty.label}
      tone={difficultyTone[difficulty.key]}
      onBack={() => setSelection(null)}
    />;
  }

  return (
    <main className="min-h-screen bg-[#f7f8fb] px-4 py-6 text-neutral-950 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <header className="mb-6 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Link
              href={`/subjects/${id}`}
              className="text-sm font-semibold text-blue-700 hover:text-blue-900"
            >
              ← 返回数学主页
            </Link>
            <p className="mt-8 text-xs font-semibold uppercase tracking-[0.2em] text-blue-500">
              PDF Generated Practice
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              五年级下册数学新题训练
            </h1>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-neutral-600">
              已按上传 PDF 的单元目录和题型风格生成新题。8 个单元，每单元中等、困难、超级困难各 100 题。
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3 text-sm">
            <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
              <p className="text-2xl font-bold">{MATH_GENERATED_UNITS.length}</p>
              <p className="mt-1 text-neutral-500">单元</p>
            </div>
            <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
              <p className="text-2xl font-bold">{MATH_GENERATED_UNITS.length * 300}</p>
              <p className="mt-1 text-neutral-500">新题</p>
            </div>
            <div className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
              <p className="text-2xl font-bold">100</p>
              <p className="mt-1 text-neutral-500">每场</p>
            </div>
          </div>
        </header>

        <section className="mb-6 rounded-2xl border border-blue-100 bg-white p-5 shadow-sm">
          <div className="grid gap-4 md:grid-cols-[1.2fr_1fr] md:items-center">
            <div>
              <p className="text-sm font-bold text-neutral-900">{PDF_MATH_SOURCE_SUMMARY.fileName}</p>
              <p className="mt-2 text-sm leading-6 text-neutral-600">
                {PDF_MATH_SOURCE_SUMMARY.scannedLocalMaterials}
                PDF 共 {PDF_MATH_SOURCE_SUMMARY.pages} 页，出题结构参考“基础、拓展、探究”的递进方式。
              </p>
            </div>
            <p className="rounded-2xl bg-blue-50 p-4 text-sm leading-6 text-blue-900">
              {PDF_MATH_SOURCE_SUMMARY.questionStyle}
            </p>
          </div>
        </section>

        <section className="grid gap-4">
          {MATH_GENERATED_UNITS.map((unit) => (
            <article
              key={unit.id}
              className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-blue-600 px-3 py-1 text-xs font-bold text-white">
                      Unit {unit.order}
                    </span>
                    <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold text-neutral-600">
                      {unit.sourceRange}
                    </span>
                    <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold text-neutral-600">
                      {getGeneratedUnitTotal()} 题
                    </span>
                  </div>
                  <h2 className="mt-3 text-xl font-bold tracking-tight">{unit.title}</h2>
                  <p className="mt-2 text-sm leading-6 text-neutral-600">
                    <MathText text={unit.focus} />
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {unit.styleNotes.map((note) => (
                      <span
                        key={note}
                        className="rounded-full border border-neutral-200 px-3 py-1 text-xs text-neutral-500"
                      >
                        {note}
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenReviewUnitId((current) => (current === unit.id ? "" : unit.id))
                    }
                    className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-bold text-amber-700 transition hover:border-amber-300 hover:bg-amber-100"
                  >
                    {openReviewUnitId === unit.id ? "收起知识总结" : "展开知识总结与解题思路"}
                  </button>
                </div>
                <div className="grid shrink-0 gap-2 sm:grid-cols-3 lg:w-[420px]">
                  {MATH_GENERATED_DIFFICULTIES.map((item) => (
                    <button
                      key={item.key}
                      onClick={() => {
                        finishPracticeRound();
                        setSelection({ unit, difficulty: item });
                      }}
                      className={`rounded-xl border px-4 py-3 text-left transition hover:-translate-y-0.5 hover:shadow-md ${difficultyTone[item.key]}`}
                    >
                      <p className="text-sm font-bold">{item.label}</p>
                      <p className="mt-1 text-xs opacity-80">100 题</p>
                    </button>
                  ))}
                </div>
              </div>
              {openReviewUnitId === unit.id && (
                <div className="mt-5">
                  <UnitReviewPanel unit={unit} />
                </div>
              )}
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}
