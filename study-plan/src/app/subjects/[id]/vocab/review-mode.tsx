import { useState } from "react";
import type { Word } from "@/lib/types";

function fmtInterval(days: number): string {
  if (days === 0) return "新词";
  if (days === 1) return "1天后";
  if (days < 7) return `${days}天后`;
  if (days < 30) return `${Math.round(days / 7)}周后`;
  if (days < 365) return `${Math.round(days / 30)}个月后`;
  return `${Math.round(days / 365)}年后`;
}

const RATING_BUTTONS = [
  { quality: 0, label: "不会", sub: "1天", color: "bg-red-500 hover:bg-red-600" },
  { quality: 1, label: "困难", sub: "1天", color: "bg-orange-500 hover:bg-orange-600" },
  { quality: 2, label: "一般", sub: "", color: "bg-blue-500 hover:bg-blue-600" },
  { quality: 3, label: "简单", sub: "", color: "bg-emerald-500 hover:bg-emerald-600" },
];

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

  // The server already applies its clock and sorts the due queue.
  const [error, setError] = useState(false);

  if (queue.length === 0) {
    return (
      <div className="fixed inset-0 bg-white z-50 flex items-center justify-center">
        <div className="text-center p-8">
          <div className="text-6xl mb-4">🎉</div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            没有需要复习的单词
          </h2>
          <p className="text-gray-500 mb-6">所有单词都已复习完毕!</p>
          <button
            onClick={onFinish}
            className="px-6 py-3 bg-emerald-500 text-white rounded-xl font-medium hover:bg-emerald-600 transition"
          >
            返回
          </button>
        </div>
      </div>
    );
  }

  if (currentIdx >= queue.length) {
    return (
      <div className="fixed inset-0 bg-white z-50 flex items-center justify-center">
        <div className="text-center p-8">
          <div className="text-6xl mb-4">✅</div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            复习完成!
          </h2>
          <p className="text-gray-500 mb-6">
            本次复习了 {currentIdx} 个单词
          </p>
          <button
            onClick={onFinish}
            className="px-6 py-3 bg-emerald-500 text-white rounded-xl font-medium hover:bg-emerald-600 transition"
          >
            返回
          </button>
        </div>
      </div>
    );
  }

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

  return (
    <div className="fixed inset-0 bg-white z-50 flex flex-col">
      {/* Top bar */}
      <div className="flex items-center justify-between p-4 border-b border-gray-100">
        <button
          onClick={onFinish}
          disabled={rating}
          className="text-gray-500 hover:text-gray-700 font-medium"
        >
          ✕ 退出
        </button>
        <span className="text-sm text-gray-500">
          {currentIdx + 1} / {queue.length}
        </span>
        <span className="text-sm text-emerald-600 font-medium">
          已完成 {currentIdx}
        </span>
      </div>

      {/* Progress bar */}
      <div className="h-1 bg-gray-100">
        <div
          className="h-full bg-emerald-500 transition-all duration-300"
          style={{ width: `${((currentIdx + 1) / queue.length) * 100}%` }}
        />
      </div>

      {/* Card */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md text-center">
          {/* Word */}
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            {currentWord.word}
          </h1>
          <p className="text-lg text-gray-400 mb-8">{currentWord.phonetic}</p>

          {!showAnswer ? (
            <button
              onClick={() => setShowAnswer(true)}
              className="w-full py-4 bg-gray-100 text-gray-600 rounded-2xl text-lg font-medium hover:bg-gray-200 transition"
            >
              点击查看答案
            </button>
          ) : (
            <div className="space-y-6">
              {/* Meaning */}
              <div className="bg-gray-50 rounded-2xl p-6">
                <p className="text-2xl font-semibold text-gray-800">
                  {currentWord.meaning}
                </p>
                {currentWord.example && (
                  <p className="text-gray-500 mt-3 text-sm">
                    {currentWord.example}
                  </p>
                )}
              </div>

              {/* Interval info */}
              <p className="text-xs text-gray-400">
                当前间隔: {fmtInterval(currentWord.interval)} | 重复次数:{" "}
                {currentWord.repetitions}
              </p>

              {error && <p role="alert" className="text-red-600">复习记录未保存，请重试。</p>}
              <div className="grid grid-cols-4 gap-2">
                {RATING_BUTTONS.map((btn) => (
                  <button
                    key={btn.quality}
                    onClick={() => handleRate(btn.quality)}
                    disabled={rating}
                    className={`${btn.color} text-white rounded-xl py-3 font-medium transition disabled:opacity-50`}
                  >
                    <div className="text-sm">{btn.label}</div>
                    {btn.sub && (
                      <div className="text-xs opacity-75">{btn.sub}</div>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
