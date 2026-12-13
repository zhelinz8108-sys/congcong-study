"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import s from "./review.module.css";

type Chapter = { id: number; title: string };

const tabs = [
  ["unit", "单元复习"], ["focus", "考点串讲"], ["exam", "期末自测"], ["index", "全书索引"],
] as const;

function watchHash(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

function watchChecklist(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("term-checklist", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("term-checklist", callback);
  };
}

function useChecklist(key: string) {
  const [temporary, setTemporary] = useState<string | null>(null);
  const stored = useSyncExternalStore(watchChecklist, () => {
    try { return localStorage.getItem(key) || ""; }
    catch { return null; }
  }, () => "");
  const marks = temporary ?? stored ?? "";
  const done = Array.from({ length: 8 }, (_, i) => i + 1).filter(id => marks.includes(String(id)));
  function toggle(n: number) {
    const next = (done.includes(n) ? done.filter(id => id !== n) : [...done, n]).join("");
    try {
      localStorage.setItem(key, next);
      setTemporary(null);
      window.dispatchEvent(new Event("term-checklist"));
    } catch { setTemporary(next); }
  }
  return { done, toggle, temporary: temporary !== null || stored === null };
}

export function useReview<T extends Chapter>(units: T[], storageKey: string) {
  const hash = useSyncExternalStore(watchHash, () => location.hash.slice(1), () => "");
  const tab = tabs.find(([id]) => id === hash)?.[0] ?? "unit";
  const unit = units.find(u => "unit-" + u.id === hash) ?? units[0];
  const { done, toggle, temporary } = useChecklist(storageKey);
  const [last, setLast] = useState(1);
  if (tab === "unit" && unit.id !== last) setLast(unit.id);
  return { hash, tab, unit, done, toggle, temporary, last };
}

type Review = ReturnType<typeof useReview>;

export function ReviewTabs({ review }: { review: Review }) {
  const { tab, unit, last } = review;
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    if ((nav.current?.getBoundingClientRect().top ?? 0) < 0) nav.current?.scrollIntoView({ block: "start" });
  }, [tab, unit.id]);
  return <nav className={s.tabs} ref={nav} aria-label="总复习导航">
    {tabs.map(([id, label]) =>
      <a key={id} href={"#" + (id === "unit" ? "unit-" + last : id)}
        aria-current={tab === id ? "page" : undefined}>{label}</a>)}
  </nav>;
}

export function UnitPicker({ review, units, format }: {
  review: Review; units: Chapter[]; format: (id: number) => string;
}) {
  const { unit, done, temporary } = review;
  return <>
    <div className={s.unitLabel}>
      <b>选单元</b>
      <small>{temporary ? "本次" : "本机"}已复习 {done.length} / {units.length}</small>
    </div>
    <nav className={s.numbers} aria-label="选择复习单元">
      {units.map(u => <a key={u.id} href={"#unit-" + u.id} aria-label={format(u.id) + " " + u.title + (done.includes(u.id) ? " 已复习" : "")}
        aria-current={unit.id === u.id ? "step" : undefined}>{u.id}
        {done.includes(u.id) && <span aria-hidden="true">✓</span>}</a>)}
    </nav>
  </>;
}

export function Heading({ n, children }: { n: number; children: ReactNode }) {
  return <h3 className={s.heading}><span>{String(n).padStart(2, "0")}</span>{children}</h3>;
}
