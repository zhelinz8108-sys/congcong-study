import { getFamilySession } from "@/server/family-session";
import { getEnglishSixKnowledgeBook } from "@/server/english-six-knowledge";
import { firstHalf } from "@/lib/english-term/units-1-4";
import { secondHalf } from "@/lib/english-term/units-5-8";
import { catalogue } from "@/lib/english-term/detail/catalogue";
import { exam } from "@/lib/english-term/exam";
import { TermReview } from "./term-review";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const metadata = { title: "六上英语期末总复习 · 聪聪学习计划" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const session = await getFamilySession();
  if (!session.access.allowed) return null;
  const { id } = await params;
  const book = await getEnglishSixKnowledgeBook();
  // Keep authorised lessons in the existing reader. Only its actual anchors
  // and headings are needed here alongside the new revision material.
  const units = [...firstHalf, ...secondHalf].map(unit => ({
    ...unit,
    index: catalogue[unit.id - 1].index,
    sections: book.units[unit.id - 1].sections.map(({ id, title }) => ({ id, title })),
  }));
  return <TermReview subject={id} profile={session.profile.id} units={units} exam={exam} />;
}
