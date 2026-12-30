"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ReadingFrame } from "@/components/english-six-knowledge";
import { KnowledgeSearch } from "@/components/english-knowledge-search";
import { matchesGuide } from "@/lib/english-knowledge-guide";
import s from "@/components/english-knowledge-guide.module.css";
import { lessonImage } from "../presentation";

type Lesson = {
  number: number; label: string; title: string; subtitle: string;
  sections: { id: string; title: string; terms: string }[];
};

function topic(number: number, title: string) {
  if (/^核心词汇|^重点短语/.test(title)) return "词汇与短语";
  if (number > 8) return "综合项目";
  if (/^(Story|Cartoon|课文|卡通)/.test(title)) return "课文与故事";
  if (/^(Sound|语音|文化)/.test(title)) return "语音与文化";
  if (/^(Fun|Checkout|口语|调查)/.test(title)) return "口语与写作";
  if (/^Learning/.test(title)) return "学习方法";
  return "语法与表达";
}

export default function SpringGuide({ subjectId, units }: { subjectId: string; units: Lesson[] }) {
  const base = `/subjects/${subjectId}/english/six-b`;
  const [query, setQuery] = useState("");
  const [byTopic, setByTopic] = useState(false);
  const search = query.trim();
  const visible = units.flatMap(unit => {
    const hit = matchesGuide(search, unit.label, unit.title, unit.subtitle);
    const sections = unit.sections.filter(section =>
      hit || matchesGuide(search, section.title, topic(unit.number, section.title), section.terms));
    return sections.length ? [{ ...unit, sections }] : [];
  });
  const groups = new Map<string, { number: number; label: string; id: string; title: string }[]>();
  for (const { number, label, sections } of units) {
    for (const { id, title } of sections) {
      const group = topic(number, title);
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group)!.push({ number, label, id, title });
    }
  }
  return <ReadingFrame subjectId={subjectId} lowerHome={base}>
    <KnowledgeSearch edition="六年级下册" query={query} onChange={setQuery} />
    {search ? <p role="status" className={s.result}>找到 {visible.length} 个相关单元或项目</p> :
      <div className={s.switcher} role="group" aria-label="查找方式">
        <button type="button" aria-pressed={!byTopic} onClick={() => setByTopic(false)}>按单元</button>
        <button type="button" aria-pressed={byTopic} onClick={() => setByTopic(true)}>按专题</button>
      </div>}
    {!visible.length ? <p className={s.empty} role="status">没找到，试试单元名或更短的词。</p> :
      byTopic && !search ? Array.from(groups, ([name, entries], index) =>
        <details key={name} className={s.group}>
          <summary>
            <Image src={lessonImage(entries[index % entries.length].number)} alt="" width={762} height={508} unoptimized />
            <strong>{name}</strong><span>{entries.length} 节</span>
          </summary>
          <ul className={s.chapters}>{entries.map(item => <li key={item.id}>
            <Link href={`${base}/${item.number}#${item.id}`} prefetch={false}>
              <span><strong>{item.label}</strong><small>{item.title}</small></span>
              <span aria-hidden="true">→</span>
            </Link>
          </li>)}</ul>
        </details>) :
        <nav aria-label="六下知识点单元目录" className={s.units}>
          <ol>{visible.map(({ number, label, title, subtitle, sections }) =>
            <li key={number} id={"unit-" + number}>
              <Link className={s.unit} href={base + "/" + number} prefetch={false} data-unit={number}>
                <Image src={lessonImage(number)} alt="" width={762} height={508} unoptimized loading={number === 1 ? "eager" : "lazy"} />
                <div>
                  <span className={s.unitLabel}>{label} · {subtitle}</span>
                  <h2 lang="en">{title}</h2>
                </div>
                <span className={s.go} aria-hidden="true">→</span>
              </Link>
              <details className={s.outline} key={search} open={!!search}>
                <summary>{search ? "相关内容" : "查看章节"}</summary>
                <ul>
                  <li><Link href={base + "?lesson=" + number} prefetch={false}>
                    同步练习<span aria-hidden="true">→</span>
                  </Link></li>
                  {sections.map(item => <li key={item.id}>
                    <Link href={`${base}/${number}#${item.id}`} prefetch={false}>
                      {item.title}<span aria-hidden="true">→</span>
                    </Link>
                  </li>)}
                </ul>
              </details>
            </li>)}</ol>
        </nav>}
  </ReadingFrame>;
}
