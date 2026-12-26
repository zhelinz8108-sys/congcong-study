"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { rememberEnglishUnit, selectedEnglishUnit } from "@/lib/english-unit-selection";
import { useSearchParams } from "next/navigation";
import { englishSixCollections, englishSixResources, englishSixResourceScope, englishSixResourceStage, englishSixResourceTitle, englishSixStages, type EnglishSixIndex, type SixCollection, type SixStage } from "@/lib/english-six";
import styles from "./english-six.module.css";
import type { SixBankIndex } from "@/lib/english-six-bank";

export default function EnglishSixHub({ subjectId }: { subjectId: string }) {
  const params = useSearchParams();
  const [index, setIndex] = useState<EnglishSixIndex>();
  const [bank, setBank] = useState<SixBankIndex>();
  const [error, setError] = useState("");
  const [limit, setLimit] = useState(8);
  const [lastUnit] = useState(() => selectedEnglishUnit(subjectId));
  const edition = "new";
  const collection: SixCollection = params.get("view") === "exams" ? "exams" : params.get("view") === "books" || !params.get("view") && params.get("unit") === "all" ? "books" : "units";
  const startingUnit = Number(params.get("unit") === "all" ? params.get("lastUnit") : params.get("unit"));
  const unit = Number.isInteger(startingUnit) && startingUnit >= 1 && startingUnit <= 8 ? startingUnit : lastUnit;
  const requestedStage = params.get("stage");
  const candidateStage: SixStage | "all" = englishSixStages.some(s => s.id === requestedStage) ? requestedStage as SixStage : requestedStage === "all" || collection !== "units" ? "all" : "listen";
  const period = params.get("period") === "midterm" ? "midterm" : params.get("period") === "final" ? "final" : "all";
  const search = params.get("q") ?? "";
  const base = `/subjects/${subjectId}/english/six`;

  function update(values: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    next.set("edition", edition);
    for (const [key, value] of Object.entries(values)) {
      if (value === null) next.delete(key); else next.set(key, value);
    }
    setLimit(8);
    window.history.replaceState(null, "", `${base}?${next.toString()}`);
  }

  useEffect(() => {
    if (params.get("edition") === "legacy") {
      const next = new URLSearchParams(params.toString());
      next.set("edition", edition);
      window.history.replaceState(null, "", `${base}?${next}`);
    }
  }, [params, base]);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/english/six/index", { signal: controller.signal }).then(async r => {
      if (!r.ok) throw new Error("六上资料暂时不可用");
      setIndex(await r.json());
    }).catch(e => { if (e.name !== "AbortError") setError(e.message); });
    void fetch("/api/english/six/bank", { signal: controller.signal, cache: "no-store" }).then(async r => {
      if (r.ok) setBank(await r.json() as SixBankIndex);
    }).catch(() => { /* Original resources remain available if the bank is not installed. */ });
    return () => controller.abort();
  }, []);

  const scoped = useMemo(() => index ? englishSixResources(index, edition, collection === "units" ? unit : null, "all", "", collection, collection === "exams" ? period : "all") : [], [index, edition, collection, unit, period]);
  const stageCounts = useMemo(() => Object.fromEntries(englishSixStages.map(s => [s.id, scoped.filter(r => englishSixResourceStage(r) === s.id).length])), [scoped]);
  const stage = candidateStage !== "all" && !stageCounts[candidateStage] && !(candidateStage === "test" && collection === "units") ? "all" : candidateStage;
  const resources = useMemo(() => index ? englishSixResources(index, edition, collection === "units" ? unit : null, stage, search, collection, collection === "exams" ? period : "all") : [], [index, edition, collection, unit, stage, search, period]);
  const selected = index?.units.find(u => u.number === unit);
  const bankPapers = bank?.papers.filter(p => p.edition === edition && scoped.some(r => r.id === p.sourceId)) ?? [];
  const bankCount = bankPapers.reduce((count, p) => count + p.questionCount, 0);
  const heading = collection === "units" ? `Unit ${unit} · ${selected?.title}` : collection === "books" ? "整册与跨单元资料" : period === "midterm" ? "期中复习与测评" : period === "final" ? "期末复习与测评" : "期中期末复习与测评";
  const practice = collection === "units" && (stage === "test" || stage === "all");
  const resourceQuery = new URLSearchParams(params.toString());
  resourceQuery.set("view", collection);
  resourceQuery.set("unit", collection === "units" ? String(unit) : "all");
  resourceQuery.set("edition", edition);
  resourceQuery.set("stage", stage);

  const mainStages = englishSixStages.filter(({ id }) => id === "listen" && stageCounts[id] || id === "test" && (stageCounts[id] || collection === "units"));
  const moreStages = englishSixStages.filter(s => !mainStages.includes(s) && stageCounts[s.id]);
  return <main className={`${styles.page} ${styles.library}`}>
    <Link className={styles.back} href={`/subjects/${subjectId}`}>← 返回英语</Link>
    <header className={styles.header}>
      <h1>听力与试卷</h1>
      <Link className={styles.secondary} href={`/subjects/${subjectId}/english/atlas`} prefetch={false}>期末复习图册 →</Link>
    </header>
    <Link className={styles.secondary} href={`/subjects/${subjectId}/english/final-exams`} prefetch={false}>
      译林六上期末模拟卷 · 10 套含听力，10 套全手写 →
    </Link>
    {error && <p role="alert">{error}</p>}
    {!index && !error && <p role="status">正在载入资料…</p>}
    {index && <>
      <section className={styles.navigationBand} aria-label="目录导航">
        <nav className={styles.collections} aria-label="资料范围">
          {englishSixCollections.map(c => <button key={c.id} aria-pressed={collection === c.id}
            onClick={() => update({ view: c.id, unit: c.id === "units" ? String(unit) : "all",
              lastUnit: String(unit), stage: c.id === "units" ? "listen" : "all", period: null, q: null })}>
            <strong>{c.label}</strong>
          </button>)}
        </nav>
        {collection === "units" && <nav className={styles.units} aria-label="单元">
          {index.units.map(u => <button key={u.number} aria-label={`Unit ${u.number} ${u.title}`} title={u.title}
            aria-pressed={unit === u.number} onClick={() => {
              rememberEnglishUnit(subjectId, u.number);
              update({ unit: String(u.number), stage: "listen", q: null });
            }}>{u.number}</button>)}
        </nav>}
        {collection === "exams" && <div className={styles.periods} role="group" aria-label="复习阶段">
          {(["all", "midterm", "final"] as const).map(p => <button key={p} aria-pressed={period === p}
            onClick={() => update({ period: p, stage: "all", q: null })}>
            {p === "all" ? "全部" : p === "midterm" ? "期中" : "期末"}
          </button>)}
        </div>}
      </section>

      <div className={styles.sectionHead}><h2>{heading}</h2></div>
      <nav className={styles.stages} aria-label="学习顺序">
        {mainStages.map(s => <button key={s.id} aria-pressed={stage === s.id} onClick={() => update({ stage: s.id, q: null })}>
          {s.id === "test" && collection !== "units" ? "综合测评" : s.label}
        </button>)}
        <button aria-pressed={stage === "all"} onClick={() => update({ stage: "all", q: null })}>全部</button>
        {!!moreStages.length && <select aria-label="更多资料类型" value={moreStages.some(s => s.id === stage) ? stage : ""}
          onChange={e => update({ stage: e.target.value, q: null })}>
          <option value="" disabled>更多</option>
          {moreStages.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>}
      </nav>

      {practice && <section className={styles.practiceBand} aria-label="练习与测评">
        <div className={styles.practiceEntry}>
          <div><strong>单元测评</strong><p>笔试 · 66 题</p></div>
          <Link className={styles.primary} href={`${base}/practice/${unit}`}>开始练习 →</Link>
          <Link className={styles.secondary} href={`${base}/practice/${unit}?mode=mistakes`}>错题复习</Link>
        </div>
      </section>}
      <section className={styles.resourceSection} aria-label="学习资料">
        <div className={styles.toolbar}>
          <label>
            <input type="search" aria-label="查找资料" value={search} placeholder="搜资料名称或来源"
              onChange={e => update({ q: e.target.value || null })} />
          </label>
          {!!bankCount && <Link className={styles.back} href={`${base}/bank?${resourceQuery.toString()}`}>原题练习 →</Link>}
        </div>
        <div className={styles.resourceList}>
          {resources.slice(0, limit).map(r => <Link key={r.id} href={`${base}/resource/${r.id}?${resourceQuery.toString()}`}
            prefetch={false} className={styles.resource} title={r.paths[0]}>
            <span className={styles.format} data-format={r.practice ? "quiz" : r.extension.slice(1)}>
              {r.practice ? "练习" : r.extension.slice(1).toUpperCase()}
            </span>
            <div>
              <strong>{englishSixResourceTitle(r)}</strong>
              <div className={styles.resourceMeta}>
                {collection !== "units" && <span>{englishSixResourceScope(r).label}</span>}
                {stage === "all" && <span>{englishSixStages.find(s => s.id === englishSixResourceStage(r))?.label}</span>}
                <span>{r.practice ? `${r.practice.questionCount} 道互动题` : r.pageCount > 0 ? `${r.pageCount} 页` : `${(r.size / 1048576).toFixed(1)} MB`}</span>
              </div>
            </div>
            <span className={styles.resourceStatus}>{r.practice ? "做题 →" : r.status === "ready" ? "打开 →" :
              r.status === "download-only" ? "源文件 →" : r.status === "needs-ocr" ? "部分待提取 →" : "导入待处理"}</span>
          </Link>)}
          {!resources.length && (!practice || search) && <div className={styles.empty}>
            <p>此分类暂无{search ? "匹配" : ""}资料</p>
            <button className={styles.textButton} onClick={() => update({ stage: "all", q: null })}>查看当前范围全部资料 →</button>
          </div>}
        </div>
        {limit < resources.length && <button className={styles.secondary} onClick={() => setLimit(v => v + 8)}>加载更多</button>}
      </section>
    </>}
  </main>;
}
