import Link from "next/link";
import { notFound } from "next/navigation";
import grammar from "@/data/school-grammar-index.json";
import { canReadEnglishSixKnowledge } from "@/server/english-six-knowledge-access";
import { getSchoolGrammarPages } from "@/server/grade-six-reviews";
import "@/components/school-grammar.css";

const lessons = grammar.flatMap(group => group.lessons);
type Props = { params: Promise<{ id: string; lesson: string }> };

export async function generateMetadata({ params }: Props) {
  const { lesson } = await params;
  const found = lessons.find(item => item.id === lesson);
  return { title: found ? `${found.title} · 英语语法` : "英语语法" };
}

export default async function GrammarLesson({ params }: Props) {
  if (!await canReadEnglishSixKnowledge()) return null;
  const { id, lesson } = await params;
  const index = lessons.findIndex(item => item.id === lesson);
  if (index < 0) notFound();
  const contents = await getSchoolGrammarPages();
  const base = `/subjects/${id}/english/grammar`;
  const group = grammar.find(group => group.lessons.some(item => item.id === lesson))!;
  return (
    <main className="sg sg-reader">
      <nav className="sg-nav" aria-label="语法导航">
        <Link href={`${base}#${group.id}`}>← 语法目录</Link>
        <a href="/api/grade-six-reviews/school-grammar?download=1" download>下载全册 PDF</a>
      </nav>
      <article dangerouslySetInnerHTML={{ __html: contents[index] }} />
      <nav className="sg-next" aria-label="前后专题">
        {index > 0 && <Link rel="prev" href={`${base}/${lessons[index - 1].id}`}>← {lessons[index - 1].title}</Link>}
        {index + 1 < lessons.length
          ? <Link rel="next" href={`${base}/${lessons[index + 1].id}`}>{lessons[index + 1].title} →</Link>
          : <Link href={base}>返回语法目录 ↑</Link>}
      </nav>
    </main>
  );
}
