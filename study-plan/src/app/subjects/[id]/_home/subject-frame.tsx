"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

type Term = "upper" | "lower";

function SubjectTerms({ id, name, current }: { id: string; name: string; current: Term }) {
  const home = "/subjects/" + encodeURIComponent(id);
  const terms = [
    { term: "upper", label: "六年级上册", href: home },
    { term: "lower", label: "六年级下册", href: home + (name === "英语" ? "/english/six-b" : "/math/six-lower") },
  ];
  return (
    <nav aria-label={name + "学期"} className="@container mb-5 flex gap-1 rounded-2xl border border-[#edd7bc] bg-[#f9ecdc] p-1">
      {terms.map(({ term, label, href }) => {
        const active = current === term;
        return (
          <Link
            key={term}
            href={href}
            aria-current={active ? "page" : undefined}
            prefetch={false}
            className={`flex min-h-12 min-w-0 flex-1 items-center justify-center gap-1 rounded-xl px-0.5 py-2 text-sm @min-[12rem]:text-base leading-5 font-bold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 ${
              active ? "bg-[#a44719] text-white shadow-sm" : "text-[#79492c] hover:bg-[#fffaf4]"
            }`}
          >
            {active && (
              <svg aria-hidden="true" className="hidden size-4 shrink-0 @min-[15rem]:block" viewBox="0 0 20 20" fill="none">
                <path d="m3 10 4.5 4.5L17 5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

type FrameProps = {
  id: string;
  name: string;
  term?: Term;
  children: ReactNode;
};

export function SubjectFrame({ id, name, term, children }: FrameProps) {
  const [fontSize, setFontSize] = useState(100);
  const english = name === "英语";
  const mathTerm = name === "数学" && term;
  const scale = fontSize / 100;
  return (
    <div data-school-subject={name} className={`${english ? "w-full max-w-3xl" : "max-w-lg"} ${mathTerm ? "w-full max-xl:pt-[var(--math-header-space)]" : ""} mx-auto px-5 py-8`} style={{
      zoom: scale,
      // The fixed profile bar outside this container does not scale with the lesson.
      paddingTop: english ? 68 / scale : undefined,
      ...(mathTerm && { "--math-header-space": `${68 / scale}px` }),
    }}>
      <div className={`flex flex-wrap items-center gap-3 mb-6 ${english || mathTerm ? "" : "max-lg:pt-10"}`}>
        <Link href="/" aria-label="返回首页" className="text-stone-400 hover:text-stone-600 text-xl">←</Link>
        <div className="w-3 h-3 rounded-full" style={{ background: "var(--subject-accent)" }} />
        <h1 className="text-2xl font-bold">{name}</h1>
        <div className="flex items-center gap-1 ml-auto" style={{ fontSize: "16px" }}>
          <button aria-label="减小字号" onClick={() => setFontSize(s => Math.max(70, s - 10))} className="w-7 h-7 rounded-lg border border-stone-200 text-stone-500 hover:bg-stone-100 flex items-center justify-center text-sm">A-</button>
          <span className="text-xs text-stone-400 w-8 text-center">{fontSize}%</span>
          <button aria-label="增大字号" onClick={() => setFontSize(s => Math.min(150, s + 10))} className="w-7 h-7 rounded-lg border border-stone-200 text-stone-500 hover:bg-stone-100 flex items-center justify-center text-sm">A+</button>
        </div>
      </div>
      {term && <SubjectTerms id={id} name={name} current={term} />}
      {children}
    </div>
  );
}
