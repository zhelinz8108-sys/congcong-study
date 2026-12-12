import { Activity, memo, useState } from "react";
import dynamic from "next/dynamic";
import type { Unit } from "@/lib/types";
import type { WordBook } from "./vocabulary";

const SentenceContent = dynamic(() => import("./sentence-content"), {
  loading: () => <p className="p-4 text-center text-stone-500" role="status">加载单词中...</p>,
});

function SentenceCard({ unit, onDeleteWord }: { unit: Unit; onDeleteWord: () => void }) {
  const [mode, setMode] = useState<"unopened" | "open" | "collapsed">("unopened");
  const expanded = mode === "open";

  return (
    <div className="overflow-hidden rounded-[28px] border border-stone-200 bg-white shadow-[0_18px_45px_rgba(15,23,42,0.06)]">
      <button
        onClick={() => setMode(expanded ? "collapsed" : "open")}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-4 bg-white px-4 py-4 text-left transition hover:bg-stone-50 sm:px-5"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-lg font-semibold text-emerald-700 transition ${
              expanded ? "rotate-45" : ""
            }`}
          >
            +
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="break-words text-base font-semibold text-slate-900">
                {unit.name}
              </h4>
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                {unit.word_count ?? 0} 词
              </span>
            </div>
            <p className="mt-1 text-xs leading-5 text-stone-500">
              展开后可听整句、逐词朗读，并切换遮挡练习。
            </p>
          </div>
        </div>
        <span className="shrink-0 text-sm font-medium text-stone-400">
          {expanded ? "收起" : "展开"}
        </span>
      </button>

      {mode !== "unopened" && (
        <Activity mode={expanded ? "visible" : "hidden"}>
          <SentenceContent key={unit.word_count ?? 0} unit={unit} onDeleteWord={onDeleteWord} />
        </Activity>
      )}
    </div>
  );
}

export const WordBookCard = memo(function WordBookCard({
  book,
  onDeleteWord,
}: {
  book: WordBook;
  onDeleteWord: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const custom = book.units[0]?.custom ? book.units[0] : null;

  return (
    <div className="overflow-hidden rounded-[32px] border border-stone-200 bg-white shadow-[0_20px_55px_rgba(15,23,42,0.06)]">
      <button
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="flex w-full items-start justify-between gap-4 bg-white px-5 py-5 text-left transition hover:bg-stone-50 sm:px-6"
      >
        <div className="flex min-w-0 items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-xl">
            📘
          </div>
          <div className="min-w-0">
            <h3 className="break-words text-lg font-bold text-slate-900">
              {book.groupName}
            </h3>
            <p className="mt-1 text-sm leading-6 text-stone-500">
              {custom ? "查看导入或手动添加的单词，练习朗读和拼写。" : "按句子展开单词、整句音频和逐词朗读。"}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {!custom && <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-stone-600 shadow-sm ring-1 ring-stone-200/80">
                {book.units.length} 个句子
              </span>}
              <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-stone-200">
                {book.totalWords} 个单词
              </span>
            </div>
          </div>
        </div>
        <span className="shrink-0 rounded-full bg-white px-3 py-1 text-sm font-medium text-stone-500 shadow-sm ring-1 ring-stone-200/80">
          {expanded ? "收起" : "展开"}
        </span>
      </button>

      {expanded && (custom ? (
        <SentenceContent key={book.totalWords} unit={custom} onDeleteWord={onDeleteWord} />
      ) : (
        <div className="border-t border-stone-100 bg-stone-50/60 p-4 sm:p-5">
          <div className="space-y-4">
            {book.units.map((unit) => (
              <SentenceCard key={unit.id} unit={unit} onDeleteWord={onDeleteWord} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
});
