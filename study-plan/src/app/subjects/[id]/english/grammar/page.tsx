import Link from "next/link";
import grammar from "@/data/school-grammar-index.json";
import { canReadEnglishSixKnowledge } from "@/server/english-six-knowledge-access";
import "@/components/school-grammar.css";

export const metadata = { title: "语法 · 小学与初中英语 · 聪聪学习计划" };

export default async function GrammarIndex({ params }: { params: Promise<{ id: string }> }) {
  if (!await canReadEnglishSixKnowledge()) return null;
  const { id } = await params;
  const subject = `/subjects/${id}`;
  return (
    <main className="sg sg-hub">
      <nav className="sg-nav" aria-label="板块导航">
        <Link href={subject}>← 英语首页</Link>
        <a href="/api/grade-six-reviews/school-grammar?download=1" download>下载全册 PDF</a>
      </nav>
      <header className="sg-index-title"><h1>小学与初中英语语法</h1><p>36 个图解专题 · 双语例句与练习</p></header>
      <nav className="sg-jumps" aria-label="按学段跳转">
        {grammar.map(group => <a key={group.id} href={`#${group.id}`}>{group.label}</a>)}
      </nav>
      {grammar.map(group => (
        <section className="sg-index-group" id={group.id} key={group.id}>
          <h2>{group.name}</h2>
          <ol>
            {group.lessons.map(lesson => (
              <li key={lesson.id}>
                <Link href={`${subject}/english/grammar/${lesson.id}`} prefetch={false}>
                  <span><strong>{lesson.title}</strong><small>{lesson.clue}</small></span>
                  <span className="sg-go" aria-hidden="true">→</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </main>
  );
}
