import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { GradeSixReview } from "@/components/grade-six-review";
import { scenes } from "@/lib/english-knowledge-guide";
import { rememberEnglishUnit, selectedEnglishUnit } from "@/lib/english-unit-selection";
import { scoreChanged, useDirectoryRecords } from "../english/final-exams/progress";
import s from "./english-home.module.css";

const prompts = [
  "跑道旁的同学在做什么？",
  "男孩捡到钱包后做了什么？",
  "科学家在教女孩做什么？",
  "团圆饭桌上有什么好吃的？",
  "怎么让河边更干净？",
  "骑车出门有什么好处？",
  "旧罐子能变成什么？",
  "和老照片比，哪里变了？",
];

function UnitPicker({ id }: { id: string }) {
  const [unit, setUnit] = useState(() => selectedEnglishUnit(id));
  const scene = scenes[unit];
  return <section className={s.lesson} aria-label="六上单元学习">
    <div className={s.story}>
      <Image key={unit} src={`/english-knowledge/${unit}.webp`} alt={scene.alt}
        width={762} height={506} unoptimized loading="eager" className={s.picture} />
      <div className={s.copy} aria-live="polite" aria-atomic="true">
        <p className={s.edition}>六年级上册 <span lang="en">Unit {unit}</span></p>
        <h2>{scene.name}</h2>
        <p className={s.prompt}>{prompts[unit - 1]}</p>
      </div>
      <div className={s.actions}>
        <Link href={`/subjects/${id}/english/six-knowledge/${unit}`} prefetch={false}>
          <svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18" fill="currentColor">
            <path d="M4 4.1c0-1.5 1.6-2.4 2.9-1.6l9.4 5.9c1.2.7 1.2 2.5 0 3.2l-9.4 5.9C5.6 18.3 4 17.4 4 15.9Z" />
          </svg>
          看图学英语
        </Link>
        <Link href={`/subjects/${id}/english/extension-practice/unit-${unit}`} prefetch={false}>
          <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" fill="none" strokeWidth="2" strokeLinejoin="round">
            <path d="M4 15 16 3a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9 20l-6 1zM14 5l5 5M4 15l5 5" />
          </svg>
          练 5 题
        </Link>
      </div>
    </div>
    <div role="group" aria-label="选择单元" className={s.selector}>
      <span>选单元</span>
      <div className={s.numbers}>
        {prompts.map((_, index) => {
          const number = index + 1;
          return <button key={number} type="button" aria-label={`Unit ${number} ${scenes[number].name}`}
            aria-pressed={unit === number} onClick={() => {
              setUnit(number);
              rememberEnglishUnit(id, number);
            }}>{number}</button>;
        })}
      </div>
    </div>
    <Link className={s.points} href={`/subjects/${id}/english/term-review/${unit}`} prefetch={false}>
      <strong>Unit {unit} · 逐点精讲与练习</strong><span>看例句，做练习 →</span>
    </Link>
  </section>;
}

function FinalExams({ id }: { id: string }) {
  const directory = `/subjects/${id}/english/final-exams`;
  const [preview, setPreview] = useState("");
  const [profile, setProfile] = useState<string | null>(null);
  const records = useDirectoryRecords(profile);
  useEffect(() => {
    const controller = new AbortController();
    const refresh = async () => {
      try {
        const res = await fetch("/api/english/final-exams/scores", { cache: "no-store", signal: controller.signal });
        if (!res.ok) return;
        const data = await res.json();
        if (!controller.signal.aborted) {
          setProfile(data.profile);
          setPreview(data.preview ?? "");
        }
      } catch { /* The catalogue can still be opened when progress is unavailable. */ }
    };
    void refresh();
    window.addEventListener(scoreChanged, refresh);
    window.addEventListener("pageshow", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      controller.abort();
      window.removeEventListener(scoreChanged, refresh);
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);
  const previous = Object.entries(records).find(([, row]) => row.oldScore);
  const visibleScore = preview || (previous ? `第 ${previous[0]} 卷 · 旧版成绩 ${previous[1].oldScore}` : "");
  return <section className={s.finals} aria-labelledby="english-finals-title">
    <Image src="/english-knowledge/9.webp" width={762} height={506} unoptimized loading="eager" alt="" />
    <h2 id="english-finals-title">期末模拟卷</h2>
    <p>共 40 套 · 满分 100 分</p>
    {visibleScore && <p>{visibleScore}</p>}
    <div className={s.examLinks}><Link href={directory} prefetch={false}>我的试卷与成绩 <span aria-hidden="true">→</span></Link></div>
  </section>;
}

function StudyTools({ id }: { id: string }) {
  return <nav className={s.tools} aria-label="英语学习工具">
    <Link href={`/subjects/${id}/english/six-knowledge`} prefetch={false}>
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <path d="M7 8h19a3 3 0 0 1 3 3v22H10a5 5 0 0 1-5-5V10a2 2 0 0 1 2-2Z" fill="#f8996c" />
        <path d="M29 27H10a3 3 0 0 0 0 6h19Z" fill="#fffef5" />
        <path d="M12 8v8l3-2 3 2V8" fill="#ffcb66" />
        <path d="m30 22 6 7" strokeWidth="4" />
        <circle cx="26" cy="17" r="7" fill="#fff7e9" />
        <path d="M23 16q.5-2 3-2" />
      </svg>
      <span>查知识点</span>
    </Link>
    <Link href={`/subjects/${id}/english/six-grammar`} prefetch={false}>
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <path d="M7 6h22a6 6 0 0 1 6 6v12a6 6 0 0 1-6 6H18l-7 6v-6H9a5 5 0 0 1-5-5V11a5 5 0 0 1 5-5Z" fill="#ffcf72" />
        <path d="m11 23 4-11h1l4 11m-7-4h5m10 4v-7m0 4a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z" strokeWidth="2.2" />
        <path d="M33 2v8m-4-4h8" />
      </svg>
      <span>语法专项</span><small>人教 PEP</small>
    </Link>
    <Link href={`/subjects/${id}/english/six`} prefetch={false}>
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <path d="M5 24v-5a15 15 0 1 1 30 0v5h-4v-5a11 11 0 0 0-22 0v5Z" fill="#ec9c91" />
        <rect x="3" y="19" width="10" height="14" rx="4" fill="#ec9c91" />
        <rect x="27" y="19" width="10" height="14" rx="4" fill="#ec9c91" />
        <path d="M17 23v4m3-8v12m3-8v4" />
      </svg>
      <span>听力与试卷</span>
    </Link>
  </nav>;
}

export function EnglishLinks({ id }: { id: string }) {
  return (
    <div className={s.home}>
      <Link href={`/subjects/${id}/vocab`} className={s.vocabulary} aria-label="单词学习">
        <Image src="/vocabulary/reading-bird.svg" width={116} height={73} unoptimized alt="" />
        <span>
          <strong>单词学习</strong>
          <small>背单词 · 听例句 · 复习</small>
        </span>
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
          <path d="M5 12h14m-6-6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.2"
            strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </Link>
      <FinalExams id={id} />
      <Link href={`/subjects/${id}/english/focus`} className={s.breakthrough} prefetch={false}>
        <Image src="/english-knowledge/11.webp" width={820} height={512} alt="" unoptimized />
        <strong>专项突破</strong>
        <small>16 个题型 · 32 个知识点</small>
        <span>选专项练习 <span aria-hidden="true">→</span></span>
      </Link>
      <Link href={`/subjects/${id}/english/term-review`} className={s.termReview} aria-label="六上英语期末总复习" prefetch={false}>
        <Image src="/english-term/reading.webp" width={2021} height={778} alt="" unoptimized />
        <strong>六上英语期末总复习</strong>
        <small>全册连读 · 考点详解 · 期末自测</small>
        <span>开始复习 <span aria-hidden="true">→</span></span>
      </Link>
      <UnitPicker id={id} />
      <StudyTools id={id} />
    </div>
  );
}

export function MathLinks({ id }: { id: string }) {
  return (
    <div className="space-y-4">
      <Link href={`/subjects/${id}/math/six-lower`} className="relative block overflow-hidden rounded-2xl border border-teal-800/20 bg-[#e4f3eb] px-6 py-7 text-[#144d46] shadow-sm transition-colors hover:bg-[#d8eee4]" prefetch={false}>
        <svg aria-hidden="true" viewBox="0 0 190 136" className="absolute top-2 right-1 h-32 w-44 opacity-20 sm:right-6 sm:opacity-90" fill="none" stroke="#297760" strokeWidth="2">
          <circle cx="93" cy="65" r="61" fill="#fff5cf" stroke="none"/>
          <path d="M23 35v61a32 11 0 0 0 64 0V35" fill="#85ceba"/><ellipse cx="55" cy="35" rx="32" ry="11" fill="#effcf5"/>
          <path d="M23 96a32 11 0 0 1 64 0" strokeDasharray="5 4"/>
          <path d="M88 107l39-79 39 79a39 13 0 0 1-78 0" stroke="#ae6130" fill="#f7ba74"/>
          <path d="M88 107a39 13 0 0 1 78 0M127 28v79h39" stroke="#ae6130" strokeDasharray="4 4"/>
        </svg>
        <div className="relative"><h2 className="text-3xl font-bold">六下数学</h2>
          <p className="mt-2 text-sm font-medium">全册图解 · 章节专项 · 期中和期末模拟</p>
          <span className="mt-4 inline-block rounded-xl bg-[#176352] px-4 py-2 font-bold text-white">进入六下 →</span>
        </div>
      </Link>
      <GradeSixReview subject="math" href={`/subjects/${id}/math/atlas`} />
      <Link
        href={`/subjects/${id}/math/problem-bank`}
        className="block rounded-2xl border border-caramel-200 bg-white p-5 shadow-sm transition-colors hover:border-caramel-300 hover:bg-caramel-50"
        style={{ borderLeftWidth: 4, borderLeftColor: "var(--subject-accent)" }}
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-stone-900">题库</h2>
            <p className="mt-1 text-sm text-stone-400">
              六上 · 章节专项 · 综合练习 · 由易到难
            </p>
          </div>
          <span className="text-stone-400">→</span>
        </div>
      </Link>
      <Link href={`/subjects/${id}/math/extension-bank`} className="block rounded-2xl border border-amber-200 bg-amber-50/60 p-5 shadow-sm transition-colors hover:bg-amber-100/60" style={{ borderLeftWidth: 4, borderLeftColor: '#b87835' }}>
        <div className="flex items-center justify-between gap-4"><div><h2 className="text-2xl font-bold text-stone-900">拓展题库</h2><p className="mt-1 text-sm leading-6 text-stone-500">六上 8 个章节 · 每章 100 题 · 选择与填空 · 提交后看解析</p></div><span aria-hidden="true" className="text-amber-600">→</span></div>
      </Link>
      <Link href={`/subjects/${id}/math/final-exams`} className="block rounded-2xl border border-[#e1cdbb] border-l-4 border-l-[#945a3d] bg-[#fffaf5] p-5 shadow-sm transition-colors hover:bg-[#fbf1e7]">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-stone-900">期末模拟</h2>
            <p className="mt-1 text-sm leading-6 text-stone-600">六上数学 · 40 份试卷 · 第 31–40 卷为冲刺提高卷 · 每卷 50 题 · 交卷后看成绩和解析</p>
          </div>
          <span aria-hidden="true" className="text-[#945a3d]">→</span>
        </div>
      </Link>
      <Link href={`/subjects/${id}/math/week`} className="block rounded-2xl border border-[#bfdcd5] border-l-4 border-l-[#167566] bg-[#f3faf6] p-5 shadow-sm transition-colors hover:bg-[#e9f6f0]" prefetch={false}>
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-stone-900">七天数学专项训练</h2>
            <p className="mt-1 text-sm leading-6 text-stone-600">六上 · 每天 30–40 分钟 · 审题与说理、计费、圆、行程、位置和综合应用 · 第七天复测</p>
          </div>
          <span aria-hidden="true" className="text-[#17675d]">→</span>
        </div>
      </Link>
    </div>
  );
}
