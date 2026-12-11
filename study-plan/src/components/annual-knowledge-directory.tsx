"use client";

import Link from "next/link";
import { useState } from "react";
import type { AnnualSectionSummary } from "@/lib/annual-knowledge";
import styles from "./annual-knowledge.module.css";

export function AnnualKnowledgeDirectory({ sections, base }: { sections: AnnualSectionSummary[]; base: string }) {
  const [search, setSearch] = useState("");
  const needle = search.trim().normalize("NFKC").toLowerCase();
  const visible = sections.filter(section => [section.group, section.title, section.subtitle, section.terms].join(" ").normalize("NFKC").toLowerCase().includes(needle));
  const groups = [...new Set(visible.map(section => section.group))];
  const groupId = (group: string) => "group-" + sections.find(section => section.group === group)!.slug;

  return <div className={styles.directory}>
    <div className={styles.find}>
      <label htmlFor="annual-search">查找知识点</label>
      <input id="annual-search" type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="输入单元、篇目或字词" />
      {needle && <p role="status">{visible.length ? `找到 ${visible.length} 节` : "没有找到匹配的章节。可以试试课文题目、英文原词或更短的关键词。"}</p>}
    </div>
    {groups.length > 0 && <nav className={styles.jumps} aria-label="按板块跳转">
      {groups.map(group => <a key={group} href={`#${groupId(group)}`}>{group}</a>)}
    </nav>}
    {groups.map(group => <section className={styles.group} id={groupId(group)} key={group}>
      <h2>{group}</h2>
      <ul>{visible.filter(section => section.group === group).map(section =>
        <li key={section.slug}><Link prefetch={false} data-annual-chapter={section.slug} href={`${base}/${section.slug}`}>
          <span><strong>{section.title}</strong><small>{section.subtitle}</small></span><span className={styles.arrow} aria-hidden="true">→</span>
        </Link></li>)}</ul>
    </section>)}
  </div>;
}
