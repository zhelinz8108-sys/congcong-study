"use client";

import Image from "next/image";
import Link from "next/link";
import { extensionConfig } from "@/lib/extension-practice";
import { roundSize } from "@/lib/english-extension-round";
import { useGrade6BankProgress } from "@/lib/grade6-bank-progress";
import { bankStats, type BankManifest } from "@/lib/grade6-bank-types";
import { ProgressStatus } from "./progress";
import styles from "./practice.module.css";

export function EnglishPracticeDirectory({ subjectId, manifest }: { subjectId: string; manifest: BankManifest }) {
  const config = extensionConfig(subjectId, "english");
  const state = useGrade6BankProgress(subjectId, config.apiBase, config.storageNamespace);
  const { ready, progress: { responses } } = state;
  const total = bankStats(manifest.collections.flatMap(c => c.questions.map(q => q.id)), responses);
  return <main className={styles.page}>
    <Link className={styles.back} href={`/subjects/${subjectId}`}>← 返回英语</Link>
    <h1>单元练习</h1>
    <p className="mb-4 text-teal-800">选一个单元，每次练 {roundSize} 题。</p>
    <ProgressStatus {...state} />
    <nav aria-label="选择练习单元" className="space-y-3">
      {manifest.collections.map(collection => {
        const stats = bankStats(collection.questions.map(q => q.id), responses);
        const done = stats.answered === collection.questionCount;
        return <Link className={styles.unit} key={collection.id} href={`${config.backHref}/${collection.id}`} prefetch={false}>
          <Image unoptimized src={`/english-knowledge/${(collection.chapter ?? 0) + 1}.webp`} width={100} height={72} alt="" />
          <span className="min-w-0 grow">
            <strong lang="en">{collection.title}</strong>
            {ready && stats.answered > 0 && <span className="block text-sm text-teal-800">
              已答 {stats.answered} · 答对 {stats.correct}
            </span>}
          </span>
          <span className="shrink-0 text-sm font-semibold text-teal-800">
            {ready && (done ? "回顾" : stats.answered ? "继续" : "开始")} →
          </span>
        </Link>;
      })}
    </nav>
    {ready && <details className={styles.records}>
      <summary>查看练习记录</summary>
      <p>已答 {total.answered} / {manifest.total} 题 · 答对 {total.correct} 题{total.accuracy !== null && ` · 正确率 ${total.accuracy}%`}</p>
      {manifest.version === "english-extension-short-v2" && <p>选择题按新版短选项统计，填空题沿用原进度。</p>}
    </details>}
  </main>;
}
