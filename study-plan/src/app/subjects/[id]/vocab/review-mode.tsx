import { useEffect, useRef, useState } from "react";
import { formatInterval } from "@/lib/sm2";
import type { Word } from "@/lib/types";
import { useSentenceAudio } from "./use-sentence-audio";
import s from "./review-mode.module.css";

const ratings = [
  { quality: 0, label: "没想起", mouth: "M11 23 Q16 18 21 23" },
  { quality: 1, label: "有点难", mouth: "M11 22 L21 20" },
  { quality: 2, label: "想起来了", mouth: "M11 20 Q16 25 21 20" },
  { quality: 3, label: "很轻松", mouth: "M10 19 Q16 29 22 19 Z" },
];

function Listen({ word }: { word: Word }) {
  const { playing, error, speak } = useSentenceAudio();
  return <>
    <div className={s.sound}>
      {word.phonetic && <span lang="en">{word.phonetic}</span>}
      <button type="button" aria-pressed={!!playing} onClick={() => speak(word.word, word.id, 0.9)}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" fill="none">
          {playing ? <rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor" /> :
            <path d="M3 9h4l5-4v14l-5-4H3z M16 9a4 4 0 0 1 0 6 M19 5a9 9 0 0 1 0 14" />}
        </svg>
        {playing ? "停止" : "听发音"}
      </button>
    </div>
    {error && <p className={s.error} role="status">{error}</p>}
  </>;
}

function Finished({ count, onFinish }: { count: number; onFinish: () => void }) {
  return <section className={`${s.paper} ${s.done}`}>
    <svg width="170" height="128" viewBox="0 0 170 128" aria-hidden="true" fill="none" stroke="#68391f" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx="86" cy="112" rx="66" ry="8" fill="#f6e4ce" stroke="none" />
      <g transform="rotate(-12 75 65)">
        <rect x="35" y="24" width="88" height="78" rx="9" fill="#e6898b" />
        <rect x="42" y="17" width="88" height="78" rx="9" fill="#fffef6" />
        <path d="M55 34h26m-26 12h56M55 58h56" stroke="#cb9673" />
      </g>
      <path d="M28 64q-1-6 5-6h35l8 8h64q5 0 4 6l-6 32q-1 6-8 6H43q-7 0-8-7z" fill="#ffce69"/>
      <path d="M38 70l5 27" stroke="#fff2c2" strokeWidth="4"/>
      <circle cx="88" cy="87" r="16" fill="#fffef6"/>
      {count ? <path d="M81 87l5 5 10-11" strokeWidth="3"/> :
        <path d="M82 85v1m12-1v1m-10 5q4 4 8 0" />}
      <path d="m142 19 3 9 9 3-9 3-3 9-3-9-9-3 9-3zM19 34l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#ffce69" stroke="#d38b26" strokeWidth="1.5"/>
      <path d="m22 18 5 5M148 50h7" stroke="#da795b" strokeWidth="4"/>
    </svg>
    <h1>{count ? "复习完成！" : "暂时没有待复习的单词"}</h1>
    <p>{count ? <>这次复习了 <strong>{count}</strong> 个单词。</> : "可以回词书挑几个新词学一学。"}</p>
    <button type="button" className={s.primary} onClick={onFinish}>返回单词学习</button>
  </section>;
}

export default function ReviewMode({
  words: queue,
  onFinish,
  onReview,
}: {
  words: Word[];
  onFinish: () => void;
  onReview: (wordId: string, quality: number) => Promise<void>;
}) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [rating, setRating] = useState(false);
  const [error, setError] = useState(false);
  const page = useRef<HTMLElement>(null);

  useEffect(() => {
    page.current?.scrollIntoView({ block: "start" });
    page.current?.focus({ preventScroll: true });
  }, [currentIdx]);

  // The server already applies its clock and sorts the due queue.
  const currentWord = queue[currentIdx];
  const handleRate = async (quality: number) => {
    if (rating) return;
    setRating(true);
    try {
      await onReview(currentWord.id, quality);
      setError(false);
      setCurrentIdx((i) => i + 1);
      setShowAnswer(false);
    } catch {
      setError(true);
    } finally {
      setRating(false);
    }
  };

  return <main ref={page} className={s.review} tabIndex={-1}
    aria-label={currentWord ? `单词复习，第 ${currentIdx + 1} 张，${currentWord.word}` : "复习结果"}>
    {!currentWord ? <Finished count={currentIdx} onFinish={onFinish} /> :
      <div className={s.deck}>
        <div className={s.bar}>
          <button type="button" onClick={onFinish} disabled={rating}>
            <svg width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M17 10H3m6-6-6 6 6 6"/>
            </svg>
            退出复习
          </button>
          <span>已完成 <b>{currentIdx}</b> / {queue.length}</span>
        </div>
        <progress aria-label="已复习单词" value={currentIdx} max={queue.length} />
        <article key={currentWord.id} className={s.paper}>
          <div className={s.front}>
            <span className={s.number}>第 {currentIdx + 1} 张</span>
            <h1 lang="en" className={currentWord.word.length > 12 ? s.long : undefined}>{currentWord.word}</h1>
            <Listen word={currentWord} />
          </div>
          <div className={s.back}>
            {showAnswer ?
              <div className={s.answer} role="status">
                <p>{currentWord.meaning || "暂缺释义"}</p>
                {currentWord.example && <p>{currentWord.example}</p>}
              </div> :
              <p>还记得它的意思吗？</p>}
            <button type="button" className={showAnswer ? s.hide : s.primary}
              aria-expanded={showAnswer} disabled={rating} onClick={() => setShowAnswer(!showAnswer)}>
              <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" fill="none">
                <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/>
                <circle cx="12" cy="12" r="3"/>
                {showAnswer && <path d="M3 3l18 18"/>}
              </svg>
              {showAnswer ? "再遮住" : "翻开看词义"}
            </button>
          </div>
        </article>
        {showAnswer && <>
          <fieldset className={s.rating} disabled={rating}>
            <legend>{rating ? "正在保存…" : error ?
              <span role="alert" className={s.error}>复习记录未保存，请再选一次。</span> : "刚才想起来了吗？"}</legend>
            <div>
              {ratings.map(({ quality, label, mouth }) =>
                <button type="button" key={quality} data-quality={quality} onClick={() => handleRate(quality)}>
                  <svg viewBox="0 0 32 32" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <circle cx="16" cy="16" r="14" fill="white" />
                    {quality === 3 ? <path d="M8 14q2-5 5 0m6 0q2-5 5 0"/> : <path d="M11 13v2m10-2v2"/>}
                    <path d={mouth} fill={quality === 3 ? "currentColor" : "none"}/>
                  </svg>
                  {label}
                </button>)}
            </div>
          </fieldset>
          <details className={s.record}>
            <summary>复习记录</summary>
            <p>当前间隔 {formatInterval(currentWord.interval)} · 连续记住 {currentWord.repetitions} 次</p>
            <p>选“没想起”或“有点难”，明天会再复习。</p>
          </details>
        </>}
      </div>}
  </main>;
}
