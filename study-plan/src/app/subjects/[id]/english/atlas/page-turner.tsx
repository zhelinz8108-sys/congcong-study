"use client";

import { useSyncExternalStore } from "react";

function watchPage(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

export function PageTurner({ ids }: { ids: string[] }) {
  const target = useSyncExternalStore(watchPage, () => location.hash.slice(1), () => "");
  const current = ids.indexOf(ids.includes(target) ? target : "contents");
  return <nav className="ea-nav ea-turn" aria-label="图册翻页">
    {current > 0 && <a href={"#" + ids[current - 1]}>← 上一页</a>}
    <span aria-live="polite">{current + 1} / {ids.length}</span>
    {current < ids.length - 1 && <a href={"#" + ids[current + 1]}>下一页 →</a>}
  </nav>;
}
