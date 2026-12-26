"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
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

function watchHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

export default function EnglishSixKnowledgeHub({ subjectId, units, chapters }: {
  subjectId: string; units: GuideUnit[]; chapters: AnnualSectionSummary[];
}) {
  const base = `/subjects/${subjectId}/english/six-knowledge`;
  const hash = useSyncExternalStore(watchHash, () => location.hash.slice(1), () => "");
  const [filter, setFilter] = useState({ hash, value: "" });
  const query = filter.hash === hash ? filter.value : "";
  const byTopic = hash === "topics" || hash.startsWith("group-");
  useEffect(() => {
    // Old bookmarks point to group headings that now live under the topic tab.
    if (hash.startsWith("group-")) document.getElementById(hash)?.scrollIntoView();
  }, [hash]);
  const search = query.trim();
  const indexed = chapters.map(chapter => ({ ...chapter, unit: linkedUnit(chapter, units) }));
  const matches = indexed.filter(chapter => matchesGuide(search, chapter.group, chapter.title, chapter.subtitle, chapter.terms));
  const topics = matches.filter(chapter => !chapter.unit);
  const groups = [...new Set(topics.map(chapter => chapter.group))];
  const visible = units.flatMap(unit => {
    const hit = matchesGuide(search, "Unit " + unit.number, unit.title, scenes[unit.number].name);
    const related = (hit ? indexed : matches).filter(chapter => chapter.unit === unit.number);
    const sections = unit.sections.filter(section => hit || matchesGuide(search, section.title));
    const practice = search ? unit.practice.filter(p => matchesGuide(search, p.terms)) : [];
    return !hit && !related.length && !sections.length && !practice.length ? [] : [{ ...unit, sections, related, practice }];
  });
  const label = (title: string) => /六下|下册|下学期/.test(title) && !/拓展/.test(title) ? title + " · 拓展" : title;
  const groupId = (group: string) => "group-" + chapters.find(item => item.group === group)!.slug;

  return <ReadingFrame subjectId={subjectId}>
    <header className={s.cover}>
      <Image src="/english-knowledge/cover.webp" alt="" width={1540} height={593} unoptimized loading="eager" />
      <div>
        <p>英语 · 六年级上册</p>
        <h1>查知识点</h1>
      </div>
    </header>
    <div className={s.search}>
      <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5" />
      </svg>
      <input type="search" value={query} aria-label="查找知识点" onChange={event => setFilter({ hash, value: event.target.value })}
        placeholder="搜单元、知识点或英文单词" />
      {query && <button type="button" onClick={() => setFilter({ hash, value: "" })}>清空</button>}
    </div>
    {visible.length + groups.length ? <>
      {search ? <p role="status" className={s.result}>找到 {visible.length} 个单元、{topics.length} 篇专题</p> :
        <div className={s.switcher} role="group" aria-label="查找方式">
          <button type="button" aria-pressed={!byTopic} onClick={() => { location.hash = "by-unit"; }}>按单元</button>
          <button type="button" aria-pressed={byTopic} onClick={() => { location.hash = "topics"; }}>按专题</button>
        </div>}
      {visible.length > 0 && <nav aria-label="六上知识点单元目录" className={s.units} id="units" hidden={!search && byTopic}>
        <ol>
          {visible.map(({ number, title, sections, related, practice }) => <li key={number} id={"unit-" + number}>
            <Link className={s.unit} href={base + "/" + number} prefetch={false} data-unit={number}>
              <KnowledgePicture scene={number} eager={number === 1} />
              <div>
                <span className={s.unitLabel}>Unit {number} · {scenes[number].name}</span>
                <h2 lang="en">{title}</h2>
              </div>
              <span className={s.go} aria-hidden="true">→</span>
            </Link>
            <details className={s.outline} key={search} open={!!search && (visible.length === 1 || sections.length <= 2)}>
              <summary>{search ? "相关内容" : "查看章节"}</summary>
              <ul>
                <li><Link prefetch={false} href={`/subjects/${subjectId}/english/term-review/${number}`}>
                  逐点精讲与练习<span aria-hidden="true">→</span>
                </Link></li>
                {practice.map(p => <li key={p.point}>
                  <Link prefetch={false} href={`/subjects/${subjectId}/english/term-review/${number}?point=${p.point}`}>
                    {p.title}<span aria-hidden="true">→</span>
                  </Link>
                </li>)}
              </ul>
              {!!sections.length && <ul>{sections.map(item => <li key={item.id}>
                <Link prefetch={false} href={base + "/" + number + "#" + item.id}>{item.title}<span aria-hidden="true">→</span></Link>
              </li>)}</ul>}
              <ChapterLinks chapters={related} base={base} unit={title} />
            </details>
          </li>)}
        </ol>
      </nav>}
      <div hidden={!search && !byTopic}>
        {groups.map(group => {
          const entries = topics.filter(topic => topic.group === group);
          return <details key={group + search} id={groupId(group)} className={s.group}
            open={search ? groups.length === 1 || topics.length <= 8 : groupId(group) === hash}>
            <summary>
              <KnowledgePicture scene={sceneForTopic(group + " " + entries[0].title)} />
              <strong>{label(group)}</strong><span>{entries.length} 篇</span>
            </summary>
            <ChapterLinks chapters={entries} base={base} />
          </details>;
        })}
        {groups.length > 0 && <p className={s.note}>下册内容供拓展阅读，请以学校实发课本为准。</p>}
      </div>
    </> : <p className={s.empty} role="status">没找到，试试单元名或更短的词。</p>}
  </ReadingFrame>;
}
