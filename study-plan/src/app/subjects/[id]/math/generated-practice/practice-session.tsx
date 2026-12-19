import { memo, useEffect, useRef, useState } from "react";
import { QuestionFigure } from "@/components/question-figure";
import { MathText } from "@/components/math-text";
import { finishPracticeRound, submitInPracticeRound } from "@/lib/practice-round";
import type { MathGeneratedDifficulty, MathGeneratedQuestion, MathGeneratedUnit } from "@/lib/math-generated-practice";
import { UnitReviewPanel } from "./unit-review-panel";

type PublicGeneratedQuestion = Omit<MathGeneratedQuestion, "answer" | "acceptableAnswers" | "explanation" | "wrongReasons">;

type AnswerRecord = {
  value: string;
  isCorrect: boolean;
  feedback: { answer: string; explanation: string; wrongReason: string };
};

const optionLetters = ["A", "B", "C", "D"];
const numberTone = {
  active: "bg-blue-600 text-white",
  correct: "bg-emerald-100 text-emerald-800",
  wrong: "bg-rose-100 text-rose-800",
  pending: "bg-neutral-100 text-neutral-600 hover:bg-neutral-200",
};
const typeLabel = (type: MathGeneratedQuestion["type"]) =>
  type === "choice" ? "选择题" : "填空题";

type Props = {
  selectedUnit: MathGeneratedUnit;
  difficulty: MathGeneratedDifficulty;
  difficultyLabel: string;
  tone: string;
  onBack: () => void;
};

const endpoint = "/api/math/generated-practice";

export function PracticeSession({ selectedUnit, difficulty, difficultyLabel, tone, onBack }: Props) {
  const [showSessionReview, setShowSessionReview] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, AnswerRecord>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [questions, setQuestions] = useState<PublicGeneratedQuestion[]>([]);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [retry, setRetry] = useState(0);
  const saving = useRef(false);
  const active = useRef(false);

  // The parent mounts a fresh session for each selection. Returning to the
  // directory cancels only the read; a pending first submission must finish.
  useEffect(() => {
    const controller = new AbortController();
    active.current = true;
    let disposed = false;
    const query = new URLSearchParams({ unit: selectedUnit.id, difficulty });
    const timer = setTimeout(() => controller.abort(), 20000);
    void fetch(endpoint + "?" + query, { cache: "no-store", signal: controller.signal })
      .then(async response => {
        const result = await response.json();
        if (!response.ok || !result.questions?.length || !result.attempts) {
          throw new Error(result.error || "学习记录暂不可用");
        }
        if (controller.signal.aborted) return;
        setQuestions(result.questions);
        setAnswers(result.attempts);
      })
      .catch(error => {
        if (disposed) return;
        if (controller.signal.aborted) setNotice("读取超时，请重试");
        else setNotice(error instanceof Error ? error.message : "学习记录暂不可用");
      })
      .finally(() => clearTimeout(timer));
    return () => {
      disposed = true;
      active.current = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [selectedUnit.id, difficulty, retry]);

  const currentQuestion = questions[currentIndex];
  if (!currentQuestion) {
    return <main className="min-h-screen bg-[#fff9f2] p-8 text-center">
      <p role="status">{notice || "正在读取学习记录…"}</p>
      {notice && <button className="mr-4 py-3 text-blue-700" onClick={() => {
        setNotice("");
        setRetry(attempt => attempt + 1);
      }}>重新读取</button>}
      <button className="py-3" onClick={onBack}>返回单元选择</button>
    </main>;
  }
  const currentAnswer = answers[currentQuestion.id];
  const answeredCount = Object.keys(answers).length;
  const correctCount = Object.values(answers).filter(answer => answer.isCorrect).length;
  const progressPercent = Math.round((answeredCount / questions.length) * 100);

  const recordAnswer = async (question: PublicGeneratedQuestion, value: string) => {
    if (answers[question.id] || saving.current) return;
    saving.current = true;
    setPending(true);
    setNotice("");
    try {
      const response = await submitInPracticeRound(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question_id: question.id, value }),
        cache: "no-store",
        signal: AbortSignal.timeout(20000),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "提交失败");
      if (!active.current) return;
      if (answeredCount + 1 === questions.length) finishPracticeRound();
      setAnswers(previous => ({ ...previous, [question.id]: result }));
    } catch (error) {
      if (active.current) setNotice(error instanceof Error ? error.message : "提交失败");
    } finally {
      saving.current = false;
      if (active.current) setPending(false);
    }
  };

  const updateFillDraft = (question: PublicGeneratedQuestion, value: string) => {
    if (answers[question.id]) {
      return;
    }

    setDrafts((prev) => ({ ...prev, [question.id]: value }));
  };

  const submitFillAnswer = (question: PublicGeneratedQuestion) => {
    if (answers[question.id]) {
      return;
    }

    const value = drafts[question.id]?.trim() ?? "";
    if (!value) return;
    void recordAnswer(question, value);
  };

  const goNext = () => setCurrentIndex((index) => Math.min(index + 1, questions.length - 1));
  const goPrev = () => setCurrentIndex((index) => Math.max(index - 1, 0));

  const feedbackReason = currentAnswer && !currentAnswer.isCorrect
    ? currentAnswer.feedback.wrongReason ?? `这个答案没有满足题干条件。正确答案是 ${currentAnswer.feedback.answer}。`
    : "";

  return (
    <main className="min-h-screen bg-[#fff9f2] px-4 py-5 text-neutral-950 sm:px-6">
      <div className="mx-auto max-w-7xl">
        <header className="mb-5 rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <button
                onClick={onBack}
                className="text-sm font-semibold text-blue-700 hover:text-blue-900"
              >
                ← 返回单元选择
              </button>
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-blue-600 px-3 py-1 text-xs font-bold text-white">
                  Unit {selectedUnit.order}
                </span>
                <span className={`rounded-full border px-3 py-1 text-xs font-bold ${tone}`}>
                  {difficultyLabel}
                </span>
                <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold text-neutral-600">
                  {questions.length} 题
                </span>
              </div>
              <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
                {selectedUnit.shortTitle}
              </h1>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-neutral-600">
                {selectedUnit.focus}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-sm sm:w-[360px]">
              <div className="rounded-xl bg-neutral-50 p-3">
                <p className="text-xl font-bold">{answeredCount}</p>
                <p className="text-xs text-neutral-500">已答</p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
                <p className="text-xl font-bold">{correctCount}</p>
                <p className="text-xs">正确</p>
              </div>
              <div className="rounded-xl bg-blue-50 p-3 text-blue-700">
                <p className="text-xl font-bold">{progressPercent}%</p>
                <p className="text-xs">进度</p>
              </div>
            </div>
          </div>
          <div className="mt-5 h-2 overflow-hidden rounded-full bg-neutral-100">
            <div
              className="h-full rounded-full bg-blue-600 transition-all"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </header>

        <section className="mb-5 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-600">
                Review First
              </p>
              <h2 className="mt-1 text-lg font-black">{selectedUnit.shortTitle}课前复习</h2>
            </div>
            <button
              type="button"
              onClick={() => setShowSessionReview((value) => !value)}
              className="w-fit rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-bold text-amber-700 transition hover:border-amber-300 hover:bg-amber-100"
            >
              {showSessionReview ? "收起复习内容" : "展开复习内容"}
            </button>
          </div>
          {showSessionReview && (
            <div className="mt-4">
              <UnitReviewPanel unit={selectedUnit} compact />
            </div>
          )}
        </section>

        <div className="grid gap-5">
          <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm sm:p-7">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-600 text-lg font-bold text-white">
                  {currentIndex + 1}
                </span>
                <div>
                  <p className="text-xs font-semibold text-neutral-400">第 {currentIndex + 1} 题</p>
                  <div className="mt-1 flex flex-wrap gap-2">
                    <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold text-neutral-600">
                      {typeLabel(currentQuestion.type)}
                    </span>
                    {currentQuestion.tags.slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <span className="rounded-full bg-neutral-100 px-3 py-1 text-sm font-semibold text-neutral-600">
                {currentIndex + 1} / {questions.length}
              </span>
            </div>

            <p className="rounded-2xl border border-amber-100 bg-amber-50 px-5 py-6 text-2xl font-bold leading-relaxed tracking-tight text-neutral-950">
              <MathText text={currentQuestion.prompt} />
            </p>
              <QuestionFigure stem={currentQuestion.prompt} />
            {notice && <p role="alert" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3">{notice}</p>}

            {currentQuestion.type === "choice" ? (
              <div className="mt-6 grid gap-3">
                {currentQuestion.options?.map((option, optionIndex) => {
                  const selected = currentAnswer?.value === option;
                  const correct = currentAnswer && option === currentAnswer.feedback.answer;
                  const wrongSelected = selected && currentAnswer && !currentAnswer.isCorrect;
                  const answered = Boolean(currentAnswer);
                  return (
                    <button
                      key={option}
                      type="button"
                      disabled={answered || pending}
                      aria-pressed={selected}
                      onClick={() => void recordAnswer(currentQuestion, option)}
                      className={`flex items-center gap-4 rounded-2xl border px-5 py-4 text-left text-lg font-semibold transition ${
                        correct
                          ? "border-emerald-400 bg-emerald-50 text-emerald-800"
                          : wrongSelected
                            ? "border-rose-400 bg-rose-50 text-rose-700"
                            : selected
                              ? "border-blue-400 bg-blue-50 text-blue-800"
                              : answered
                                ? "border-neutral-100 bg-white text-neutral-400"
                                : "border-neutral-200 bg-white hover:border-blue-300 hover:bg-blue-50"
                      }`}
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neutral-200 bg-white text-sm font-bold text-neutral-600">
                        {optionLetters[optionIndex]}
                      </span>
                      <span>
                        <MathText text={option} />
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="mt-6">
                <label className="text-sm font-semibold text-neutral-600" htmlFor="generated-answer">答案</label>
                <input
                  id="generated-answer"
                  maxLength={3000}
                  value={currentAnswer?.value ?? drafts[currentQuestion.id] ?? ""}
                  onChange={(event) => updateFillDraft(currentQuestion, event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter") return;
                    event.preventDefault();
                    if (currentAnswer) goNext();
                    else submitFillAnswer(currentQuestion);
                  }}
                  disabled={Boolean(currentAnswer) || pending}
                  placeholder="输入答案后点击提交"
                  className={`mt-2 w-full rounded-2xl border px-5 py-4 text-2xl font-bold outline-none transition disabled:cursor-not-allowed disabled:opacity-100 ${
                    currentAnswer?.isCorrect
                      ? "border-emerald-400 bg-emerald-50"
                      : currentAnswer
                        ? "border-rose-400 bg-rose-50"
                      : "border-neutral-200 bg-white focus:border-blue-400"
                  }`}
                />
                <div className="mt-3 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => submitFillAnswer(currentQuestion)}
                    disabled={Boolean(currentAnswer) || pending || !drafts[currentQuestion.id]?.trim()}
                    className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {currentAnswer ? "已提交 · 已锁定" : pending ? "正在提交…" : "提交答案"}
                  </button>
                  <span className="text-sm text-neutral-500">填完后提交，或按 Enter。</span>
                </div>
              </div>
            )}

            {currentAnswer && (
              <section
                className={`mt-7 rounded-3xl p-5 ${
                  currentAnswer.isCorrect ? "bg-emerald-50" : "bg-rose-50"
                }`}
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0">
                    <p
                      className={`text-xl font-bold ${
                        currentAnswer.isCorrect ? "text-emerald-700" : "text-rose-700"
                      }`}
                    >
                      {currentAnswer.isCorrect ? "答对了。" : "这题选错了。"}
                    </p>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-2xl border border-white/80 bg-white p-4">
                        <p className="text-xs font-semibold text-neutral-400">你的答案</p>
                        <p className="mt-1 text-lg font-bold">
                          <MathText text={currentAnswer.value} />
                        </p>
                      </div>
                      <div className="rounded-2xl border border-emerald-200 bg-white p-4 text-emerald-800">
                        <p className="text-xs font-semibold text-emerald-600">正确答案</p>
                        <p className="mt-1 text-lg font-bold">
                          <MathText text={currentAnswer.feedback.answer} />
                        </p>
                      </div>
                    </div>
                    {!currentAnswer.isCorrect && (
                      <p className="mt-4 text-base leading-7 text-rose-800">
                        <MathText text={feedbackReason} />
                      </p>
                    )}
                    <p className="mt-4 text-base leading-7 text-neutral-700">
                      <MathText text={currentAnswer.feedback.explanation} />
                    </p>
                  </div>
                  <button
                    onClick={goNext}
                    disabled={currentIndex === questions.length - 1}
                    className="shrink-0 rounded-2xl bg-slate-950 px-7 py-4 text-lg font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    下一题
                  </button>
                </div>
              </section>
            )}

            <div className="mt-6 flex items-center justify-between gap-3">
              <button
                onClick={goPrev}
                disabled={currentIndex === 0}
                className="rounded-xl border border-neutral-200 bg-white px-4 py-2 text-sm font-bold text-neutral-700 hover:bg-neutral-50 disabled:opacity-40"
              >
                上一题
              </button>
              <button
                disabled={pending}
                onClick={() => {
                  finishPracticeRound();
                  setCurrentIndex(0);
                  setShowSessionReview(true);
                  setDrafts({});
                  setNotice("");
                }}
                className="rounded-xl border border-neutral-200 bg-white px-4 py-2 text-sm font-bold text-neutral-700 hover:bg-neutral-50"
              >
                回到第一题
              </button>
            </div>
          </section>

          <QuestionNavigator
            questions={questions}
            answers={answers}
            currentIndex={currentIndex}
            correctCount={correctCount}
            onSelect={setCurrentIndex}
          />
        </div>
      </div>
    </main>
  );
}

const QuestionNavigator = memo(function QuestionNavigator({ questions, answers, currentIndex, correctCount, onSelect }: {
  questions: PublicGeneratedQuestion[];
  answers: Record<string, AnswerRecord>;
  currentIndex: number;
  correctCount: number;
  onSelect: (index: number) => void;
}) {
  return (
    <aside className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-bold">答题概览</h2>
      <p className="mt-1 text-sm text-neutral-500">
        {correctCount}/{Object.keys(answers).length} 正确
      </p>
      <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
        <span className={`rounded-lg px-2 py-1 ${numberTone.active}`}>当前题</span>
        <span className={`rounded-lg px-2 py-1 ${numberTone.correct}`}>✓ 正确</span>
        <span className={`rounded-lg px-2 py-1 ${numberTone.wrong}`}>× 错误</span>
      </div>
      <div className="mt-5 grid grid-cols-5 gap-2 sm:grid-cols-10">
        {questions.map((question, index) => {
          const answer = answers[question.id];
          const active = index === currentIndex;
          const status = !answer ? "pending" : answer.isCorrect ? "correct" : "wrong";
          return (
            <button
              key={question.id}
              aria-current={active ? "step" : undefined}
              aria-label={`第 ${index + 1} 题，${!answer ? "未答" : answer.isCorrect ? "正确" : "错误"}`}
              onClick={() => onSelect(index)}
              className={`flex min-h-10 flex-col items-center justify-center rounded-xl text-sm font-bold transition ${active ? numberTone.active : numberTone[status]}`}
            >
              {index + 1}
              {answer && <span className="text-xs leading-none" aria-hidden="true">{answer.isCorrect ? "✓" : "×"}</span>}
            </button>
          );
        })}
      </div>
    </aside>
  );
});
