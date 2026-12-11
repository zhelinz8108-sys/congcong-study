"use client";

import { useState } from "react";
import type { AnnualTable } from "@/lib/annual-knowledge";
import styles from "./annual-knowledge.module.css";

export function AnnualKnowledgeTable({ block }: { block: AnnualTable }) {
  const [hidden, setHidden] = useState<number | null>(null);
  const { headers, rows, practice } = block;
  const columns = practice === "words" ? [0, 1] : practice === "dictation" ? [1, 2] : practice === "recitation" ? [1] : [];
  return <div className={styles.tableBox}>
    {columns.length > 0 && <div className={styles.studyTools} aria-label="遮挡自测">
      {columns.map(i => <button key={i} type="button" aria-pressed={hidden === i} onClick={() => setHidden(hidden === i ? null : i)}>
        {hidden === i ? "显示" : "隐藏"}{practice === "recitation" ? "诗文" : headers[i]}
      </button>)}
    </div>}
    <table className={styles.table} data-stacked={headers.length > 2 || undefined}>
      <thead><tr>{headers.map((header, i) => <th scope="col" key={i}>{header}</th>)}</tr></thead>
      <tbody>{rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>
        {headers.length > 2 && <span className={styles.mobileLabel} aria-hidden="true">{headers[j]}</span>}
        <span style={hidden === j ? { visibility: "hidden" } : undefined}>{cell}</span>
      </td>)}</tr>)}</tbody>
    </table>
  </div>;
}
