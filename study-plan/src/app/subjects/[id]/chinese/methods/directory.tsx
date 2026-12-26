"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { groups, type Group, type MethodLink } from "@/lib/chinese-methods/model";
import s from "./methods.module.css";

type Props = {
  base: string;
  entries: MethodLink[];
  topics: { key: string; name: string }[];
};

export default function Directory({ base, entries, topics }: Props) {
  const params = useSearchParams();
  const topic = topics.find(t => t.key === params.get("topic"));
  const groupIds = Object.keys(groups) as Group[];
  const group = groupIds.find(g => g === params.get("group")) ?? "story";
  const [input, setInput] = useState("");
  const query = input.trim();
  const list = entries.filter(item => {
    if (query) {
      const topicName = topics.find(t => t.key === item.topic)?.name ?? "";
      return [item.title, item.cue, groups[item.group], topicName, item.group === "writing" ? "作文 习作" : ""]
        .some(field => field.includes(query));
    }
    return topic ? item.topic === topic.key : item.group === group;
  });

  return (
    <section>
      <input className={s.search} type="search" value={input} placeholder="搜全部题型，如 人物、图表、开头"
        aria-label="搜索全部题型" onChange={event => setInput(event.target.value)} />
      <nav aria-label="技巧分类" className={s.tabs}>
        {groupIds.map(id => (
          <Link key={id} href={base + "/methods?group=" + id} scroll={false} prefetch={false}
            aria-current={!query && !topic && group === id ? "page" : undefined} onClick={() => setInput("")}>
            {groups[id]}
          </Link>
        ))}
      </nav>
      <div className={s.count} role="status">
        {query ? "全部分类的搜索结果" : topic?.name ?? groups[group]} · {list.length} 讲
        {query && <button onClick={() => setInput("")}>清空搜索</button>}
      </div>
      {list.length === 0 && <p>没找到相关题型，试试“概括”“词语”或“选材”。</p>}
      <ol className={s.list}>
        {list.map(({ id, title, cue, group }, i) => (
          <li key={id} id={id}>
            <Link href={base + "/methods/" + id} prefetch={false}>
              <span className={s.number}>{String(i + 1).padStart(2, "0")}</span>
              <span><strong>{title}</strong><small>{query && groups[group] + " · "}{cue}</small></span>
              <span aria-hidden="true">→</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
