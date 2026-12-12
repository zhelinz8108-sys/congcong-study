"use client";

import Image from "next/image";
import Link from "next/link";
import { createContext, useContext, type ReactNode } from "react";
import type { ReviewUnit } from "@/lib/english-term/types";
import type { EnglishKnowledgeSpeechApi } from "@/components/use-english-knowledge-speech";
import s from "./review.module.css";

export type Chapter = ReviewUnit & { sections: { id: string; title: string }[] };
export const ReadAloud = createContext<EnglishKnowledgeSpeechApi | null>(null);

export function Listen({ text, label }: { text: string; label?: string }) {
  const speech = useContext(ReadAloud);
  if (!speech?.supported) return null;
  const same = speech.activeItemId === text;
  const active = same && (speech.status === "playing" || speech.status === "loading");
  return <button type="button" aria-pressed={active} className={s.listen}
    aria-label={active ? "停止朗读" : label ?? "朗读 " + text}
    onClick={() => active ? speech.stop() : speech.play([{ id: text, text }])}>
    <svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true">
      {active ? <rect x="5" y="5" width="14" height="14" rx="2" /> : <>
        <path d="M3 9h4l6-5v16l-6-5H3z" />
        <path d="M16 8q4 4 0 8M19 5q7 7 0 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </>}
    </svg>
    {label && (active ? "停止朗读" : label)}
  </button>;
}

const art = [
  "男孩戴着纸王冠，勇敢地在聚光灯下表演", "女孩拿着撕破的故事书向同学说明情况",
  "农业科学家用放大镜观察稻穗", "一家人围在生日蛋糕前，为爷爷庆生",
  "同学们沿河慢跑，戴着手套捡起塑料瓶", "男孩边刷牙边关掉水龙头",
  "女孩把鞋盒做成带有纽扣眼睛的机器人蜡笔盒", "爷爷用手机给孩子读故事",
];

export function Picture({ unit }: { unit: number }) {
  return <div className={s.picture}>
    <Image src={unit <= 4 ? "/english-term/autumn.webp" : "/english-term/winter.webp"}
      width={1536} height={1024} alt={art[unit - 1]} unoptimized
      style={{ left: unit % 2 === 0 ? "-100%" : "0", top: (unit - 1) % 4 > 1 ? "-100%" : "0" }} />
  </div>;
}

export function Heading({ n, children }: { n: number; children: ReactNode }) {
  return <h3 className={s.heading}><span>{String(n).padStart(2, "0")}</span>{children}</h3>;
}

export function Sample({ text }: { text: string }) {
  return <div className={s.sample}><p lang="en">{text}</p><Listen text={text} /></div>;
}

export function Sound({ sound, unit }: { sound: ReviewUnit["sound"]; unit: number }) {
  return <div className={s.sound}>
    <strong>{sound.label}</strong>
    <div className={s.sounds}>{sound.examples.map(word =>
      <span key={word} lang="en">{word}<Listen text={word} /></span>)}</div>
    <p>{sound.hint}</p>
    {unit === 1 && <div className={s.extraSound}><b>ee 也常读 /iː/</b><Sample text="keep, green, tree" /></div>}
  </div>;
}

export function ChapterLinks({ unit, base, index = false, expand = false }: {
  unit: Chapter; base: string; index?: boolean; expand?: boolean;
}) {
  return <details className={s.chapters} open={expand}>
    <summary>{index ? "查看" : "本单元完整讲解 · "} {unit.sections.length} 节{index ? "完整讲解" : ""}</summary>
    {unit.sections.map(section => <Link key={section.id} prefetch={false} data-reference={index ? section.id : undefined}
      href={base + "/six-knowledge/" + unit.id + "#" + section.id}>
      {section.title}<span aria-hidden="true">→</span>
    </Link>)}
  </details>;
}
