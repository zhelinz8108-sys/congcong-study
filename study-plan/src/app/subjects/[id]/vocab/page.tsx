"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import Link from "next/link";
import { WordBookCard } from "./word-book";
import { saveReview, useVocabulary } from "./use-vocabulary";

function LoadingMode() {
  return <div className="p-8 text-center text-emerald-700" role="status">加载中...</div>;
}

const InteractiveMemorizeMode = dynamic(
  () => import("@/components/interactive-memorize-mode").then(module => module.InteractiveMemorizeMode),
  { loading: LoadingMode }
);
const ReviewMode = dynamic(() => import("./review-mode"), { loading: LoadingMode });
const AddWordForm = dynamic(() => import("./word-forms").then(module => module.AddWordForm), { loading: LoadingMode });
const ImportForm = dynamic(() => import("./word-forms").then(module => module.ImportForm), { loading: LoadingMode });

export default function VocabPage() {
  const { id } = useParams<{ id: string }>();
  return <VocabularyWorkspace key={id} id={id} />;
}

function VocabularyWorkspace({ id }: { id: string }) {
  const { subject, summaryError, wordBooks, refresh, session, start, finish } = useVocabulary(id);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showImport, setShowImport] = useState(false);

  if (!subject) {
    if (!summaryError) return <LoadingMode />;
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p role="alert" className="text-red-500 mb-4">{summaryError}</p>
          <button onClick={refresh} className="mr-4 text-emerald-700">重试</button>
          <Link href={`/subjects/${id}`} className="text-emerald-600 hover:underline">返回</Link>
        </div>
      </div>
    );
  }

  if (session.status === "ready") {
    const common = { words: session.words, onFinish: finish, onReview: saveReview };
    if (session.mode === "review") return <ReviewMode {...common} />;
    return <InteractiveMemorizeMode {...common} subjectId={id} subjectName={subject.name || "英语"} books={wordBooks} />;
  }

  const { totalWords: totalWordCount = 0, dueCount = 0, masteredCount = 0 } = subject;
  const totalSentenceCount = subject.units?.length ?? 0;
  const totalBooks = wordBooks.length;
  const busy = session.status === "loading";
  const reviewLoading = busy && session.mode === "review";
  const memoryLoading = busy && session.mode === "memorize";

  return (
    <div className="min-h-screen bg-white">
      <div className="sticky top-0 z-20 border-b border-white/70 bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <Link
            href={`/subjects/${id}`}
            className="text-sm font-medium text-emerald-700 transition hover:text-emerald-800"
          >
            ← 返回英语主页
          </Link>
          <div className="hidden items-center gap-2 rounded-full bg-white px-3 py-1 text-sm font-medium text-emerald-700 ring-1 ring-stone-200 sm:flex">
            <span className="text-base">🔤</span>
            <span>单词学习</span>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
        <section className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
          <div className="rounded-[32px] border border-white/80 bg-white p-6 shadow-[0_24px_70px_rgba(15,23,42,0.08)] sm:p-7">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-emerald-600">
                  English Vocabulary Workspace
                </p>
                <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
                  {(subject.name || "英语")}单词学习
                </h1>
                <p className="mt-3 max-w-2xl text-sm leading-7 text-stone-600 sm:text-base">
                  按词书展开句子和单词，整句音频、逐词朗读和遮挡练习放在同一页，
                  减少来回跳转。
                </p>
              </div>

              <div className="rounded-[24px] border border-stone-200 bg-white px-4 py-4 text-sm text-emerald-800">
                <div className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">
                  词书数量
                </div>
                <div className="mt-2 text-3xl font-semibold">{totalBooks}</div>
                <p className="mt-1 text-xs leading-5 text-emerald-700/80">
                  当前按词书分组展示，适合逐本推进。
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                onClick={() => start("review")}
                disabled={busy}
                className="flex items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-medium text-white shadow-sm shadow-emerald-200 transition hover:bg-emerald-700 disabled:opacity-50"
              >
                {reviewLoading ? "加载中..." : "📝 开始复习"}
                {!reviewLoading && dueCount > 0 && (
                  <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs">
                    {dueCount} 待复习
                  </span>
                )}
              </button>

              <button
                onClick={() => setShowAddForm((v) => !v)}
                className={`rounded-2xl px-4 py-3 text-sm font-medium transition ${
                  showAddForm
                    ? "bg-stone-200 text-stone-700"
                    : "bg-white text-stone-700 shadow-sm ring-1 ring-stone-200 hover:bg-stone-50"
                }`}
              >
                {showAddForm ? "收起添加单词" : "＋ 添加单词"}
              </button>

              {dueCount === 0 && (
                <span className="rounded-full bg-stone-100 px-3 py-1.5 text-xs font-medium text-stone-500">
                  当前没有待复习单词
                </span>
              )}

            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-2">
            <div className="rounded-[28px] border border-white/80 bg-white p-5 shadow-[0_18px_50px_rgba(15,23,42,0.06)]">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-400">
                单词总数
              </p>
              <p className="mt-3 text-3xl font-semibold text-emerald-600">
                {totalWordCount}
              </p>
            </div>
            <div className="rounded-[28px] border border-white/80 bg-white p-5 shadow-[0_18px_50px_rgba(15,23,42,0.06)]">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-400">
                句子数量
              </p>
              <p className="mt-3 text-3xl font-semibold text-sky-600">
                {totalSentenceCount}
              </p>
            </div>
            <div className="rounded-[28px] border border-white/80 bg-white p-5 shadow-[0_18px_50px_rgba(15,23,42,0.06)]">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-400">
                待复习
              </p>
              <p className="mt-3 text-3xl font-semibold text-orange-500">
                {dueCount}
              </p>
            </div>
            <div className="rounded-[28px] border border-white/80 bg-white p-5 shadow-[0_18px_50px_rgba(15,23,42,0.06)]">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-stone-400">
                已掌握
              </p>
              <p className="mt-3 text-3xl font-semibold text-blue-500">
                {masteredCount}
              </p>
            </div>
          </div>
        </section>

        <div className="mt-4 flex flex-wrap items-start gap-3">
          <button
            onClick={() => start("memorize")}
            disabled={busy || wordBooks.length === 0 || totalWordCount === 0}
            className="group flex min-h-[64px] items-center gap-3 rounded-3xl border border-emerald-100 bg-emerald-50/70 px-5 py-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-200 hover:bg-emerald-50 hover:shadow-[0_16px_45px_rgba(16,185,129,0.14)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-xl shadow-sm">
              🧠
            </span>
            <span>
              <span className="block text-base font-semibold text-emerald-900">
                {memoryLoading ? "加载背单词..." : "背单词"}
              </span>
              <span className="mt-0.5 block text-xs font-medium text-emerald-700/80">
                词书选择题 · 艾宾浩斯复习
              </span>
            </span>
          </button>
          {showImport ? (
            <ImportForm subjectId={id} onImported={refresh} onCancel={() => setShowImport(false)} />
          ) : (
            <button
              onClick={() => setShowImport(true)}
              className="flex items-center gap-2 rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm font-medium text-stone-700 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-200 hover:bg-emerald-50"
            >
              📥 导入单词
            </button>
          )}
        </div>

        {summaryError && (
          <p role="alert" className="mt-3 text-rose-600">{summaryError} <button onClick={refresh}>重试</button></p>
        )}
        {!busy && session.error && (
          <div className="mt-3 rounded-2xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-600">
            {session.error}
          </div>
        )}

        {showAddForm && (
          <div className="mt-6">
            <AddWordForm
              subjectId={id}
              units={subject.units ?? []}
              onAdded={() => {
                refresh();
                setShowAddForm(false);
              }}
            />
          </div>
        )}

        {wordBooks.length > 0 ? (
          <section className="mt-8">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl font-semibold text-slate-900">词书列表</h2>
                <p className="mt-1 text-sm text-stone-500">
                  每本词书按句子展开，适合边听边记。
                </p>
              </div>
              <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-stone-500 shadow-sm ring-1 ring-stone-200/80">
                共 {wordBooks.length} 本
              </span>
            </div>

            <div className="space-y-5">
              {wordBooks.map((book) => (
                <WordBookCard
                  key={book.groupName}
                  book={book}
                  onDeleteWord={refresh}
                />
              ))}
            </div>
          </section>
        ) : (
          <div className="mt-8 rounded-[32px] border border-dashed border-stone-300 bg-white px-6 py-14 text-center shadow-sm">
            <p className="text-lg font-medium text-stone-500">暂无单词</p>
            <p className="mt-2 text-sm text-stone-400">
              点击上方“添加单词”或“导入单词”开始学习。
            </p>
          </div>
        )}
      </div>

    </div>
  );
}
