"use client";
import { useEffect, useState } from "react";
import { dailyMinutes, phase, week, type Day } from "@/lib/math-week";
import w from "./week.module.css";

const budget = dailyMinutes * 60;
export function Pace({ day, index, storageKey }: { day: Day; index: number; storageKey: string }) {
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [stored, setStored] = useState(false);
  const [local, setLocal] = useState(true);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const t = Number(localStorage.getItem(storageKey));
        if (Number.isSafeInteger(t) && t >= 0 && t <= budget) setElapsed(t);
      } catch {
        setLocal(false);
      }
      setStored(true);
    });
    return () => {
      active = false;
    };
  }, [storageKey]);
  const ticking = running && elapsed < budget;
  useEffect(() => {
    if (!ticking) return;
    const pause = () => {
      if (document.hidden) setRunning(false);
    };
    const timer = window.setInterval(() => setElapsed((t) => Math.min(t + 1, budget)), 1000);
    document.addEventListener("visibilitychange", pause);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", pause);
    };
  }, [ticking]);
  useEffect(() => {
    if (!stored || !local) return;
    try {
      localStorage.setItem(storageKey, String(elapsed));
    } catch {
      queueMicrotask(() => setLocal(false));
    }
  }, [stored, local, elapsed, storageKey]);
  const remaining = budget - elapsed;
  const minutes = Math.floor(remaining / 60);
  const period =
    day.id === "day7"
      ? "独立复测 30 分钟"
      : phase(index) +
        " · " +
        (index < 2 ? "第 1–2 题约 5 分钟" : index < 7 ? "第 3–7 题约 13 分钟" : "第 8–10 题约 12 分钟");
  return (
    <section className={w.pace} aria-label="今日安排">
      <header>
        <strong>
          第 {week.indexOf(day) + 1} 天　·　{period}
        </strong>
        <div>
          <span role="timer">
            {String(minutes).padStart(2, "0")}:{String(remaining % 60).padStart(2, "0")}
          </span>
          {remaining > 0 && (
            <button type="button" disabled={!stored} onClick={() => setRunning(!running)}>
              {ticking ? "暂停" : elapsed ? "继续计时" : "开始计时"}
            </button>
          )}
          {elapsed > 0 && !ticking && (
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setElapsed(0);
              }}
            >
              重置计时
            </button>
          )}
        </div>
      </header>
      <p>
        {!remaining
          ? "时间到，可继续作答，不会自动提交。"
          : remaining <= 300
            ? "最后 5 分钟，回看错题。"
            : "留 5 分钟订正。"}
        {day.check}
      </p>
      {!local && <p>计时仅在当前页面有效。</p>}
    </section>
  );
}
