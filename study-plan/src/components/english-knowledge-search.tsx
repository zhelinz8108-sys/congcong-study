import Image from "next/image";
import s from "./english-knowledge-guide.module.css";

export function KnowledgeSearch({ edition, query, onChange }: {
  edition: string; query: string; onChange: (value: string) => void;
}) {
  return <>
    <header className={s.cover}>
      <Image src="/english-knowledge/cover.webp" alt="" width={1540} height={593} unoptimized loading="eager" />
      <div>
        <p>英语 · {edition}</p>
        <h1>查知识点</h1>
      </div>
    </header>
    <div className={s.search}>
      <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5" />
      </svg>
      <input type="search" value={query} aria-label="查找知识点" onChange={event => onChange(event.target.value)}
        placeholder="搜单元、知识点或英文单词" />
      {query && <button type="button" onClick={() => onChange("")}>清空</button>}
    </div>
  </>;
}
