import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import s from "./english-home.module.css";

type Action = { href: string; label: string };

export function EnglishUnitCard({
  label, edition, unit, unitLabel, image, alt, title, description, learn, practice,
  group = "单元", options, select, children,
}: {
  label: string; edition: string; unit: number; unitLabel: string;
  image: string; alt: string; title: string; description: ReactNode;
  learn: Action; practice: Action; group?: string;
  options: { number: number; name: string }[];
  select: (number: number) => void; children: ReactNode;
}) {
  return <section className={s.lesson} aria-label={label}>
    <div className={s.story}>
      <Image key={image} src={image} alt={alt}
        width={762} height={506} unoptimized loading="eager" className={s.picture} />
      <div className={s.copy} aria-live="polite" aria-atomic="true">
        <p className={s.edition}>{edition} <span lang="en">{unitLabel}</span></p>
        <h2>{title}</h2>
        {description}
      </div>
      <div className={s.actions}>
        <Link href={learn.href} prefetch={false}>
          <svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18" fill="currentColor">
            <path d="M4 4.1c0-1.5 1.6-2.4 2.9-1.6l9.4 5.9c1.2.7 1.2 2.5 0 3.2l-9.4 5.9C5.6 18.3 4 17.4 4 15.9Z" />
          </svg>
          {learn.label}
        </Link>
        <Link href={practice.href} prefetch={false}>
          <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" fill="none" strokeWidth="2" strokeLinejoin="round">
            <path d="M4 15 16 3a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9 20l-6 1zM14 5l5 5M4 15l5 5" />
          </svg>
          {practice.label}
        </Link>
      </div>
    </div>
    <div role="group" aria-label={group === "单元" ? "选择单元" : "选择项目"} className={s.selector}>
      <span>选{group}</span>
      <div className={s.numbers}>
        {options.map(({ number, name }, index) =>
          <button key={number} type="button" aria-label={name}
            aria-pressed={unit === number} onClick={() => select(number)}>{index + 1}</button>)}
      </div>
    </div>
    {children}
  </section>;
}
