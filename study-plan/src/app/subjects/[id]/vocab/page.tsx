"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { WordBookCard } from "./word-book";
import { saveReview, useVocabulary } from "./use-vocabulary";
import s from "./vocabulary.module.css";

function LoadingMode() {
  return <div className={s.loading} role="status">正在打开…</div>;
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
  const [tool, setTool] = useState<"add" | "import" | null>(null);
  const [notice, setNotice] = useState("");

  if (session.status === "ready" && subject) {
    const common = { words: session.words, onFinish: finish, onReview: saveReview };
    if (session.mode === "review") return <ReviewMode {...common} />;
    return <InteractiveMemorizeMode {...common} subjectId={id} subjectName={subject.name || "英语"}
      books={wordBooks} initialBookName={session.bookName} />;
  }

  const { totalWords = 0, dueCount = 0, masteredCount = 0 } = subject ?? {};
  const busy = session.status === "loading";
  const reviewing = busy && session.mode === "review";
  const choosing = busy && session.mode === "memorize" && !session.bookName;

  return <main className={s.workspace}>
    <div className={s.wrap}>
      <Link className={s.back} href={`/subjects/${id}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7" /></svg>
        返回{subject?.name || "英语"}主页
      </Link>
      {summaryError && <p role="alert" className={s.alert}>
        {summaryError} <button type="button" onClick={refresh}>重试</button>
      </p>}
      {!subject && !summaryError && <LoadingMode />}
      {subject && <>
        <section className={s.banner} aria-labelledby="vocab-title">
          <Image src="/vocabulary/reading-bird.svg" width={376} height={236} alt="" unoptimized loading="eager" className={s.bird} />
          <div className={s.intro}>
            <h1 id="vocab-title">单词学习</h1>
            {totalWords > 0 ? <>
              <p>已掌握 <strong>{masteredCount.toLocaleString("zh-CN")}</strong> / <span>{totalWords.toLocaleString("zh-CN")} 词</span></p>
              <progress className={s.progress} aria-label="单词掌握进度" value={masteredCount} max={totalWords} />
            </> : <p>一起收集新单词吧！</p>}
          </div>
          {totalWords > 0 && <div className={s.actions}>
            <button type="button" onClick={() => start("memorize")} disabled={busy || !wordBooks.length}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 4.5a1.5 1.5 0 0 1 2.3-1.3l12 7.5a1.5 1.5 0 0 1 0 2.6l-12 7.5A1.5 1.5 0 0 1 6 19.5Z" /></svg>
              {choosing ? "加载中…" : "背单词"}
            </button>
            <button type="button" onClick={() => start("review")} disabled={busy}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10a8.5 8.5 0 1 1 2 8M4 4v6h6m2-2v5l3 1" /></svg>
              {reviewing ? "加载中…" : "开始复习"}
              {!reviewing && dueCount > 0 && <span aria-label={`${dueCount} 词待复习`}>{dueCount}</span>}
            </button>
          </div>}
          {totalWords > 0 && dueCount === 0 && <p className={s.done}>今天没有待复习的单词</p>}
        </section>

        {session.status === "idle" && session.error && <p role="alert" className={s.alert}>{session.error}</p>}

        <section aria-labelledby="shelf-heading">
          <div className={s.heading}>
            <h2 id="shelf-heading">我的词书 <small>{wordBooks.length} 本</small></h2>
            {!tool && <div className={s.manage}>
              <button type="button" onClick={() => {
                setTool("add"); setNotice("");
              }}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16" /></svg>
                添加单词
              </button>
              <button type="button" onClick={() => {
                setTool("import"); setNotice("");
              }}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3m-5 5 5-5 5 5M4 14v4a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-4" /></svg>
                导入单词
              </button>
            </div>}
          </div>
          {notice && <p role="status" className={s.notice}>{notice}</p>}
          {tool === "add" && <AddWordForm subjectId={id} units={subject.units ?? []}
            onAdded={() => { refresh(); setTool(null); setNotice("已添加到词书"); }}
            onCancel={() => setTool(null)} />}
          {tool === "import" && <ImportForm subjectId={id} onImported={refresh} onCancel={() => setTool(null)} />}
          <div className={s.shelf}>
            {wordBooks.map((book, index) => <WordBookCard key={book.groupName} book={book}
              index={index} onDeleteWord={refresh} busy={busy}
              loading={busy && session.bookName === book.groupName}
              onPractice={() => start("memorize", book.groupName)} />)}
          </div>
          {!wordBooks.length && !tool && <div className={s.empty}>
            <h3>词书还是空的</h3>
            <p>可以添加一个单词，也可以一次导入一份词表。</p>
          </div>}
        </section>
      </>}
    </div>
  </main>;
}
