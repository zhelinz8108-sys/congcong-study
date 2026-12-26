import { notFound } from "next/navigation";
import { getFamilySession } from "@/server/family-session";
import { extensionCollection } from "@/server/extension-practice/bank";
import { catalogue, attachPractice } from "@/lib/english-term/detail/catalogue";
import { PointReader } from "./point-reader";

export const dynamic = "force-dynamic";
export const metadata = { title: "逐点精讲与练习 · 译林六上英语" };

export default async function Page({ params, searchParams }: {
  params: Promise<{ id: string; unit: string }>;
  searchParams: Promise<{ point?: string }>;
}) {
  const session = await getFamilySession();
  if (!session.access.allowed) return null;
  const { id, unit } = await params;
  if (!/^[1-8]$/.test(unit)) notFound();
  const book = catalogue[Number(unit) - 1];
  const bank = await extensionCollection("english", "unit-" + unit);
  if (!bank) notFound();
  const { point } = await searchParams;
  const selected = book.points.find(item => String(item.number) === point)?.number ?? 1;
  return <PointReader key={[id, session.profile.id, unit, selected].join(":")}
    subject={id} profile={session.profile.id} unit={book.id} title={book.title}
    theme={book.theme} points={attachPractice(book, bank.questions)} initial={selected} />;
}
