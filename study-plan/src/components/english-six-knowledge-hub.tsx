"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import type { AnnualSectionSummary } from "@/lib/annual-knowledge";
import { linkedUnit, matchesGuide, sceneForTopic, scenes, type GuideUnit } from "@/lib/english-knowledge-guide";
import { ReadingFrame } from "./english-six-knowledge";
import { KnowledgePicture } from "./english-knowledge-picture";
import s from "./english-knowledge-guide.module.css";

function ChapterLinks({ chapters, base, unit }: { chapters: AnnualSectionSummary[]; base: string; unit?: string }) {
  if (!chapters.length) return null;
  return <ul className={s.chapters}>
    {chapters.map(chapter => <li key={chapter.slug}>
      <Link href={base + "/topics/" + chapter.slug} prefetch={false} data-annual-chapter={chapter.slug}>
        <span>
          <strong>{unit && matchesGuide(unit, chapter.title) ? "同步拓展" : chapter.title}</strong>
          {chapter.subtitle && <small>{chapter.subtitle}</small>}
        </span>
        <span aria-hidden="true">→</span>
      </Link>
    </li>)}
  </ul>;
}

export default function EnglishSixKnowledgeHub({ subjectId, units, chapters }: {
  subjectId: string; units: GuideUnit[]; chapters: AnnualSectionSummary[];
}) {
  const base = `/subjects/${subjectId}/english/six-knowledge`;
  const [query, setQuery] = useState("");
  const search = query.trim();
  const indexed = chapters.map(chapter => ({ ...chapter, unit: linkedUnit(chapter, units) }));
  const matches = indexed.filter(chapter => matchesGuide(search, chapter.group, chapter.title, chapter.subtitle, chapter.terms));
  const topics = matches.filter(chapter => !chapter.unit);
  const groups = [...new Set(topics.map(chapter => chapter.group))];
  const visible = units.flatMap(unit => {
    const hit = matchesGuide(search, "Unit " + unit.number, unit.title, scenes[unit.number].name);
    const related = (hit ? indexed : matches).filter(chapter => chapter.unit === unit.number);
    const sections = unit.sections.filter(section => hit || matchesGuide(search, section.title));
    return !hit && !related.length && !sections.length ? [] : [{ ...unit, sections, related }];
  });
  const label = (title: string) => /六下|下册|下学期/.test(title) && !/拓展/.test(title) ? title + " · 拓展" : title;
  const groupId = (group: string) => "group-" + chapters.find(item => item.group === group)!.slug;

  return <ReadingFrame subjectId={subjectId}>
    <header className={s.cover}>
      <Image src="/english-knowledge/cover.webp" alt="" width={1540} height={593} unoptimized loading="eager" />
      <div>
        <p>英语 · 六年级上册</p>
        <h1>六上知识点</h1>
        <span>看图说英语，听读学用法</span>
      </div>
    </header>
    <div className={s.search}>
      <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5" />
      </svg>
      <input type="search" value={query} aria-label="查找知识点" onChange={event => setQuery(event.target.value)}
        placeholder="搜单元、知识点或英文单词" />
      {query && <button type="button" onClick={() => setQuery("")}>清空</button>}
    </div>
    {visible.length + groups.length ? <>
      <nav className={s.jumps} aria-label="知识点分类">
        {visible.length > 0 && <a href="#units">单元学习</a>}
        {groups.map(group => <a key={group} href={"#" + groupId(group)}>{label(group)}</a>)}
      </nav>
      {visible.length > 0 && <nav aria-label="六上知识点单元目录" className={s.units} id="units">
        <header><h2>单元学习</h2>
          <Link href={`/subjects/${subjectId}/english/atlas`}>知识点图解 ↗</Link>
        </header>
        <ol>
          {visible.map(({ number, title, sectionCount, sections, related }) => <li key={number} id={"unit-" + number}>
            <Link className={s.unit} href={base + "/" + number} prefetch={false} data-unit={number}>
              <KnowledgePicture scene={number} eager={number === 1} />
              <div>
                <span className={s.unitLabel}>Unit {number}</span>
                <h3 lang="en">{title}</h3>
                <p>{scenes[number].name}</p>
                <small>{sectionCount} 节讲解 · 可跟读</small>
              </div>
              <span className={s.go} aria-hidden="true">→</span>
            </Link>
            {!!sections.length && <details className={s.outline} open={!!search}>
              <summary>本单元知识点 <span>{sections.length} 节</span></summary>
              <ul>{sections.map(item => <li key={item.id}>
                <Link prefetch={false} href={base + "/" + number + "#" + item.id}>{item.title}<span aria-hidden="true">→</span></Link>
              </li>)}</ul>
            </details>}
            <ChapterLinks chapters={related} base={base} unit={title} />
          </li>)}
        </ol>
      </nav>}
      {groups.map(group => {
        const entries = topics.filter(topic => topic.group === group);
        return <section key={group} id={groupId(group)} className={s.group}>
          <header>
            <KnowledgePicture scene={sceneForTopic(group + " " + entries[0].title)} />
            <div><h2>{label(group)}</h2><p>{entries.length} 节</p></div>
          </header>
          <ChapterLinks chapters={entries} base={base} />
        </section>;
      })}
    </> : <p className={s.empty} role="status">没有找到匹配的内容，试试单元名或更短的关键词。</p>}
    <footer className={s.note}>上册按 2026 年秋公开教材整理。下册内容供拓展阅读，请以学校实发课本为准。</footer>
  </ReadingFrame>;
}
