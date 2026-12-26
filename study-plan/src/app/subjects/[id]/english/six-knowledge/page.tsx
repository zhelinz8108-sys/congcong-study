import { catalogue } from "@/lib/english-term/detail/catalogue";
import type { Metadata } from "next";
import EnglishSixKnowledgeHub from "@/components/english-six-knowledge-hub";
import { canReadEnglishSixKnowledge } from "@/server/english-six-knowledge-access";
import { getEnglishSixKnowledgeBook } from "@/server/english-six-knowledge";
import { summarizeEnglishSixKnowledgeUnit } from "@/lib/english-six-knowledge";
import { getEnglishChapters } from "@/server/annual-knowledge";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const metadata: Metadata = { title: "六上知识点 · 英语" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  if (!await canReadEnglishSixKnowledge()) return null;
  const { id } = await params;
  const [book, chapters] = await Promise.all([getEnglishSixKnowledgeBook(), getEnglishChapters()]);
  const units = book.units.map(unit => ({
    ...summarizeEnglishSixKnowledgeUnit(unit),
    practice: catalogue[unit.number - 1].index.keywords.map((terms, i) => ({
      terms, title: catalogue[unit.number - 1].index.titles[i], point: i + 1,
    })),
    sections: unit.sections.map(({ id, title }) => ({ id, title })),
  }));
  return <EnglishSixKnowledgeHub subjectId={id} units={units} chapters={chapters} />;
}
