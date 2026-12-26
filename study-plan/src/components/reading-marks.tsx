"use client";

import { useEffect, useRef, useState } from "react";
import type { ShortGrade } from "@/lib/chinese-reading-model";
import s from "./reading-marks.module.css";

export function ReadingMarks({ grade, firstScore }: { grade: ShortGrade; firstScore?: number }) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (firstScore !== undefined) panel.current?.scrollIntoView({ block: "start" });
  }, [firstScore, grade]);
  const missing = grade.maxScore - grade.score;
  const compared = firstScore === undefined ? "" : grade.score === firstScore ? "和首次一样"
    : grade.score > firstScore ? `比首次多 ${grade.score - firstScore} 分` : `比首次少 ${firstScore - grade.score} 分`;
  return (
    <div ref={panel} className={s.marks} data-short-grade={grade.score}>
      <div className={s.total} role="status" aria-live="polite">
        <b>{grade.score} / {grade.maxScore} 分</b>
        <span>{firstScore !== undefined ? "改写估分" : grade.historical ? "历史作答补评" : "简答题估分"}{compared && " · " + compared}</span>
      </div>
      <div className={s.lead}>{missing ? `还有 ${missing} 个要点可以补。按下面的提示，把答案说得更完整。`
        : "每个要点都答到了！试试合上示范，用自己的话再讲一遍。"}</div>
      {grade.note && <div className={s.note}>{grade.note}</div>}
      <ol className={s.list}>
        {grade.points.map((point, i) => (
          <li className={s.point} key={i} data-earned={point.earned}>
            <div className={s.row}>
              <span className={s.pill}>{point.earned ? "已答到 +1" : "待补 0 分"}</span>
              <b>{point.label}</b>
            </div>
            {point.earned && point.evidence && <div className={s.detail}>你写到“{point.evidence}”</div>}
            {!point.earned && <div className={s.detail}><b>可以这样补　</b>{point.tip}</div>}
          </li>
        ))}
      </ol>
      <div className={s.note}>每个要点 1 分。自动批改可能没认出不同的说法，有原文依据时，可以和家长或老师一起核对。</div>
    </div>
  );
}

type Props = { first: ShortGrade; passageId: string; questionId: string; original: string };

export function ReviseShortAnswer({ first, passageId, questionId, original }: Props) {
  const [draft, setDraft] = useState(original);
  const [revision, setRevision] = useState<ShortGrade>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);

  async function recheck() {
    if (!draft.trim() || pending.current) return;
    pending.current = true;
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/chinese/reading/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "revise", passageId, questionId, value: draft }),
      });
      const data = await res.json() as { shortGrade?: ShortGrade; error?: string };
      if (!res.ok || !data.shortGrade) throw new Error(data.error || "暂时无法批改，请再试一次。");
      setRevision(data.shortGrade);
    } catch (err) {
      setError(err instanceof Error ? err.message : "暂时无法批改，请再试一次。");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <details className={s.revise}>
      <summary>改一改，再评分</summary>
      <p className={s.note}>已带入首次答案。改写只供这次练习，切换题目后不保存，也不会改变首次成绩。</p>
      <textarea aria-label="改写答案" rows={5} maxLength={8000} disabled={busy} value={draft}
        onChange={e => { setDraft(e.target.value); setRevision(undefined); setError(""); }} />
      <button type="button" disabled={busy || !draft.trim() || draft.trim() === original.trim() || !!revision}
        onClick={() => void recheck()}>{busy ? "正在批改…" : "批改我的改写"}</button>
      {error && <div role="alert">{error}</div>}
      {revision && <ReadingMarks grade={revision} firstScore={first.score} />}
    </details>
  );
}
