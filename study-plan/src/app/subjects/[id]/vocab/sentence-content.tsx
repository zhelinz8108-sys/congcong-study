import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import type { Word, Material } from "@/lib/types";
import type { VocabularyUnit } from "./vocabulary";
import { cleanMeaning, getWordUsageExamples, type SentenceInfo } from "./word-usage";
import { useSentenceAudio } from "./use-sentence-audio";

const EditWordForm = dynamic(() => import("./word-forms").then(module => module.EditWordForm));
const CUSTOM_PAGE_SIZE = 30;

type UnitContent = { words: Word[]; materials: Material[]; sentenceText: SentenceInfo | null };

export default function SentenceContent({ unit, onDeleteWord }: { unit: VocabularyUnit; onDeleteWord: () => void }) {
  const [content, setContent] = useState<UnitContent | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  const endpoint = unit.custom
    ? `/api/words?subject_id=${encodeURIComponent(unit.subject_id)}&unassigned=1`
    : `/api/units/${encodeURIComponent(unit.id)}/content`;

  useEffect(() => {
    if (content) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      try {
        const res = await fetch(endpoint, { signal });
        if (!res.ok) throw new Error();
        const data: UnitContent = await res.json();
        if (!Array.isArray(data.words)) throw new Error();
        if (!signal.aborted) setContent(unit.custom
          ? { words: data.words.filter(word => word.unit_id === null), materials: [], sentenceText: null }
          : data);
      } catch {
        if (!signal.aborted) setError(true);
      }
    }
    void load();
    return () => controller.abort();
  }, [content, retry, endpoint, unit.custom]);

  return (
    <div className="border-t border-stone-100 bg-stone-50/60 p-4 sm:p-5">
      {content ? (
        <WordList content={content} unit={unit} onDeleteWord={onDeleteWord} />
      ) : error ? (
        <p role="alert" className="text-center text-rose-600">
          单词加载失败。<button onClick={() => { setError(false); setRetry(n => n + 1); }}>重试</button>
        </p>
      ) : <p role="status" className="text-center text-stone-500">加载单词中...</p>}
    </div>
  );
}

function WordList({ content, unit, onDeleteWord }: { content: UnitContent; unit: VocabularyUnit; onDeleteWord: () => void }) {
  const [words, setWords] = useState(content.words ?? []);
  const sentenceInfo = content.sentenceText;
  const audioSrc = content.materials?.find(material => material.file_type === "audio")?.file_path;
  const { audioRef, playing, error, speak, toggleSentence, onPlay } = useSentenceAudio();
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [hideChinese, setHideChinese] = useState(false);
  const [hideEnglish, setHideEnglish] = useState(false);
  const [revealedChinese, setRevealedChinese] = useState<Set<string>>(new Set());
  const [revealedEnglish, setRevealedEnglish] = useState<Set<string>>(new Set());
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const toggleRevealChinese = (id: string) => {
    setRevealedChinese((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleRevealEnglish = (id: string) => {
    setRevealedEnglish((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleDelete = async (wordId: string) => {
    setDeleting(true);
    setDeleteError(false);
    try {
      const res = await fetch(`/api/words/${wordId}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setWords(prev => prev.filter(w => w.id !== wordId));
      onDeleteWord();
    } catch {
      setDeleteError(true);
    } finally {
      setDeleteConfirm(null);
      setDeleting(false);
    }
  };

  // Reset reveals when toggling hide modes
  const toggleHideChinese = () => {
    setHideChinese((v) => !v);
    setRevealedChinese(new Set());
  };
  const toggleHideEnglish = () => {
    setHideEnglish((v) => !v);
    setRevealedEnglish(new Set());
  };

  const filtered = useMemo(() => {
    if (!unit.custom) return [...words].sort((a, b) => a.sort_order - b.sort_order);
    const query = search.trim().toLocaleLowerCase();
    return query ? words.filter(w => `${w.word} ${w.meaning}`.toLocaleLowerCase().includes(query)) : words;
  }, [words, search, unit.custom]);
  const offset = unit.custom ? page * CUSTOM_PAGE_SIZE : 0;
  const rows = useMemo(() => {
    const visible = unit.custom ? filtered.slice(offset, offset + CUSTOM_PAGE_SIZE) : filtered;
    return visible.map(w => {
      const cleaned = cleanMeaning(w.meaning);
      return {
        w,
        meaning: cleaned || w.meaning,
        usageExamples: getWordUsageExamples(w, unit.group_name, sentenceInfo, cleaned),
      };
    });
  }, [filtered, offset, unit.custom, unit.group_name, sentenceInfo]);

  return (
    <>
      {error && <p role="alert" className="text-rose-600">{error}</p>}
      {deleteError && <p role="alert" className="text-rose-600">删除失败，请重试。</p>}
      <div className="rounded-[24px] border border-stone-200 bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-700">
              {unit.custom ? "自定义单词" : "Sentence"}
            </p>
            {unit.custom ? (
              <input
                aria-label="搜索自定义单词"
                placeholder="搜索单词或释义"
                className="mt-2 w-full rounded-xl border border-stone-200 px-3 py-2"
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(0); }}
              />
            ) : sentenceInfo ? (
              <>
                <p className="mt-3 text-lg font-semibold leading-8 text-slate-900">
                  {sentenceInfo.english}
                </p>
                <p className="mt-2 text-sm leading-7 text-slate-600">
                  {sentenceInfo.chinese}
                </p>
              </>
            ) : (
              <p className="mt-3 text-sm leading-7 text-stone-500">
                这组内容暂未提供句子预览，下面仍可直接学习单词。
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:max-w-sm lg:justify-end">
            <button
              onClick={toggleHideChinese}
              className={`rounded-full px-3.5 py-2 text-xs font-medium transition ${
                hideChinese
                  ? "bg-emerald-500 text-white shadow-sm shadow-emerald-200"
                  : "bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50"
              }`}
            >
              遮住中文
            </button>
            <button
              onClick={toggleHideEnglish}
              className={`rounded-full px-3.5 py-2 text-xs font-medium transition ${
                hideEnglish
                  ? "bg-emerald-500 text-white shadow-sm shadow-emerald-200"
                  : "bg-white text-stone-600 ring-1 ring-stone-200 hover:bg-stone-50"
              }`}
            >
              遮住英文
            </button>
            {audioSrc && (
              <button
                onClick={toggleSentence}
                className="rounded-full bg-emerald-600 px-4 py-2 text-xs font-medium text-white shadow-sm shadow-emerald-200 transition hover:bg-emerald-700"
              >
                {playing === "sentence" ? "停止整句" : "播放整句"}
              </button>
            )}
          </div>
        </div>

        {audioSrc && (
          <div className="mt-4 rounded-2xl border border-white/80 bg-white/85 p-3 shadow-sm">
            <audio
              ref={audioRef}
              className="w-full accent-emerald-500"
              controls
              preload="metadata"
              src={audioSrc}
              data-sentence-card-audio="true"
              onPlay={onPlay}
            />
          </div>
        )}
      </div>

      {unit.custom && (offset > 0 || filtered.length > CUSTOM_PAGE_SIZE) && (
        <div className="mt-3 flex justify-between text-sm text-emerald-700">
          <button disabled={!offset} className="disabled:opacity-40" onClick={() => setPage(page - 1)}>上一页</button>
          <span>第 {page + 1} 页，共 {filtered.length} 个词</span>
          <button disabled={offset + CUSTOM_PAGE_SIZE >= filtered.length} className="disabled:opacity-40" onClick={() => setPage(page + 1)}>下一页</button>
        </div>
      )}
      <div className="mt-4 space-y-3">
        {rows.map(({ w, meaning, usageExamples }, idx) => {
          const chineseHidden = hideChinese && !revealedChinese.has(w.id);
          const englishHidden = hideEnglish && !revealedEnglish.has(w.id);

          if (editing === w.id) {
            return (
              <EditWordForm
                key={w.id}
                initial={w}
                onCancel={() => setEditing(null)}
                onSave={fields => {
                  setWords(list => list.map(item => item.id === w.id ? { ...item, ...fields } : item));
                  setEditing(null);
                  if (search) setPage(0);
                }}
              />
            );
          }

          return (
            <div
              key={w.id}
              className="group rounded-[24px] border border-stone-200 bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-[0_14px_34px_rgba(16,185,129,0.10)] sm:p-4"
            >
              <div className="flex items-start gap-3">
                <button
                  onClick={() => speak(w.word, w.id, 0.85)}
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs transition ${
                    playing === w.id
                      ? "bg-emerald-500 text-white shadow-sm shadow-emerald-200"
                      : "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                  }`}
                  title={`播放 ${w.word}`}
                >
                  {playing === w.id ? "■" : "▶"}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,0.85fr)_minmax(260px,1.15fr)_auto] lg:items-start">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`cursor-pointer select-none text-lg font-semibold text-slate-900 ${
                            englishHidden
                              ? "rounded-md bg-slate-200 px-2 text-transparent"
                              : ""
                          }`}
                          onClick={() => englishHidden && toggleRevealEnglish(w.id)}
                        >
                          {w.word}
                        </span>
                        {w.phonetic && (
                          <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-500">
                            {w.phonetic}
                          </span>
                        )}
                      </div>

                      <p
                        className={`mt-2 cursor-pointer select-none text-sm leading-7 text-stone-600 ${
                          chineseHidden
                            ? "inline-block rounded-md bg-slate-200 px-2 text-transparent"
                            : ""
                        }`}
                        onClick={() => chineseHidden && toggleRevealChinese(w.id)}
                      >
                        {meaning}
                      </p>

                      {w.example && (
                        <p className="mt-2 text-xs leading-6 text-stone-500">
                          {w.example}
                        </p>
                      )}
                    </div>

                    <div className="min-w-0 rounded-2xl border border-emerald-100 bg-emerald-50/40 px-3 py-3">
                      <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-700">
                        用法
                      </p>
                      <div className="space-y-2.5">
                        {usageExamples.map((item, usageIdx) => {
                          const phraseKey = `${w.id}-usage-${usageIdx}`;
                          const isPlayingPhrase = playing === phraseKey;

                          return (
                            <div
                              key={phraseKey}
                              className="flex items-start gap-2 rounded-xl bg-white/80 p-2.5 text-sm leading-6 ring-1 ring-emerald-100/80"
                            >
                              <button
                                onClick={() => speak(item.phrase, phraseKey, 0.82)}
                                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] transition ${
                                  isPlayingPhrase
                                    ? "bg-emerald-500 text-white shadow-sm shadow-emerald-200"
                                    : "bg-white text-emerald-700 ring-1 ring-emerald-100 hover:bg-emerald-50"
                                }`}
                                title={`播放短语 ${item.phrase}`}
                              >
                                {isPlayingPhrase ? "■" : "▶"}
                              </button>
                              <div className="min-w-0">
                                {item.label && (
                                  <span className="mb-1 inline-flex rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                                    {item.label}
                                  </span>
                                )}
                                <p
                                  className={`select-none font-medium text-slate-900 ${
                                    englishHidden
                                      ? "inline-block rounded-md bg-slate-200 px-2 text-transparent"
                                      : ""
                                  }`}
                                  onClick={() => englishHidden && toggleRevealEnglish(w.id)}
                                >
                                  {item.phrase}
                                </p>
                                <p
                                  className={`mt-0.5 select-none text-xs text-stone-500 ${
                                    chineseHidden
                                      ? "inline-block rounded-md bg-slate-200 px-2 text-transparent"
                                      : ""
                                  }`}
                                  onClick={() => chineseHidden && toggleRevealChinese(w.id)}
                                >
                                  {item.chinese}
                                </p>
                                {item.note && (
                                  <p className="mt-1 text-[11px] leading-5 text-stone-400">
                                    {item.note}
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-start">
                      <span className="rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-medium text-stone-500">
                        #{offset + idx + 1}
                      </span>
                      {unit.custom && !deleteConfirm && (
                        <button className="text-xs font-medium text-emerald-700" onClick={() => setEditing(w.id)}>编辑</button>
                      )}
                      {deleteConfirm === w.id ? (
                        <div className="flex gap-1">
                          <button
                            disabled={deleting}
                            onClick={() => handleDelete(w.id)}
                            className="rounded-full bg-red-500 px-3 py-1 text-xs font-medium text-white"
                          >
                            确认
                          </button>
                          <button
                            onClick={() => setDeleteConfirm(null)}
                            className="rounded-full bg-stone-200 px-3 py-1 text-xs font-medium text-stone-600"
                          >
                            取消
                          </button>
                        </div>
                      ) : (
                        <button
                          disabled={deleting}
                          onClick={() => setDeleteConfirm(w.id)}
                          className="rounded-full bg-stone-100 px-3 py-1 text-xs font-medium text-stone-500 transition hover:bg-red-50 hover:text-red-500"
                          title="删除单词"
                        >
                          删除
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        {rows.length === 0 && (
          <div className="rounded-[24px] border border-dashed border-stone-300 bg-white px-4 py-10 text-center text-sm text-stone-400">
            {search ? "没有匹配的单词" : "暂无单词"}
          </div>
        )}
      </div>
    </>
  );
}
