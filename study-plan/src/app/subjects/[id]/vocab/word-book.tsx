import { Activity, useState } from "react";
import dynamic from "next/dynamic";
import { VocabularyCover } from "@/components/vocabulary-cover";
import type { Unit } from "@/lib/types";
import type { WordBook } from "./vocabulary";
import s from "./word-book.module.css";

const SentenceContent = dynamic(() => import("./sentence-content"), {
  loading: () => <p className="p-4 text-center text-stone-500" role="status">加载单词中…</p>,
});

const PAGE_SIZE = 8;

function Chevron() {
  return <svg className={s.chevron} viewBox="0 0 24 24" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>;
}

function SentenceCard({ unit, onDeleteWord }: { unit: Unit; onDeleteWord: () => void }) {
  const [mode, setMode] = useState<"unopened" | "open" | "collapsed">("unopened");
  const expanded = mode === "open";

  return <div className={s.sentence}>
    <button type="button" onClick={() => setMode(expanded ? "collapsed" : "open")} aria-expanded={expanded}>
      <svg className={s.wave} viewBox="0 0 24 24" aria-hidden="true">
        <path d="M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4" />
      </svg>
      <span>{unit.name}</span>
      <small>{unit.word_count ?? 0} 词</small>
      <Chevron />
    </button>
    {mode !== "unopened" && <Activity mode={expanded ? "visible" : "hidden"}>
      <SentenceContent key={unit.word_count ?? 0} unit={unit} onDeleteWord={onDeleteWord} />
    </Activity>}
  </div>;
}

function SentenceList({ units, onDeleteWord }: { units: Unit[]; onDeleteWord: () => void }) {
  const [page, setPage] = useState(0);
  const count = Math.ceil(units.length / PAGE_SIZE);
  const current = Math.max(0, Math.min(page, count - 1));
  const first = current * PAGE_SIZE;
  return <>
    {count > 1 && <div className={s.range}>
      <span>句子跟读</span>
      <button type="button" disabled={current === 0} aria-label="上一组句子" onClick={() => setPage(current - 1)}><Chevron /></button>
      <select aria-label="选择句子范围" value={current} onChange={event => setPage(Number(event.target.value))}>
        {Array.from({ length: count }, (_, i) => <option value={i} key={i}>
          第 {i * PAGE_SIZE + 1}–{Math.min((i + 1) * PAGE_SIZE, units.length)} 句
        </option>)}
      </select>
      <button type="button" disabled={current === count - 1} aria-label="下一组句子" onClick={() => setPage(current + 1)}><Chevron /></button>
    </div>}
    {units.slice(first, first + PAGE_SIZE).map(unit => <SentenceCard key={unit.id} unit={unit} onDeleteWord={onDeleteWord} />)}
  </>;
}

export function WordBookCard({ book, index, busy, loading, onPractice, onDeleteWord }: {
  book: WordBook;
  index: number;
  busy: boolean;
  loading: boolean;
  onPractice: () => void;
  onDeleteWord: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const custom = book.units[0]?.custom ? book.units[0] : null;
  return <div className={s.book}>
    <div className={s.row}>
      <h3>
        <button type="button" className={s.details} aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>
          <span className={s.cover}><VocabularyCover index={index} custom={!!custom} /></span>
          <span className={s.name}>
            <strong>{book.groupName}</strong>
            <span>{book.totalWords.toLocaleString("zh-CN")} 词
              {!custom && <span> · {book.units.length} 句</span>}
            </span>
          </span>
          <Chevron />
        </button>
      </h3>
      {book.totalWords >= 2 && <button type="button" className={s.practice} disabled={busy}
        aria-label={`背这本 · ${book.groupName}`} onClick={onPractice}>
        {loading ? "载入中" : "背这本"}
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5" /></svg>
      </button>}
    </div>
    {expanded && (custom ?
      <SentenceContent key={book.totalWords} unit={custom} onDeleteWord={onDeleteWord} /> :
      <SentenceList units={book.units} onDeleteWord={onDeleteWord} />)}
  </div>;
}
