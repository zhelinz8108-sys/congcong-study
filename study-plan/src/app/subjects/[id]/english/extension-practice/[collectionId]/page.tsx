import { notFound } from "next/navigation";
import { extensionCollection } from "@/server/extension-practice/bank";
import { EnglishPractice } from "./practice";

export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: {
  params: Promise<{ id: string; collectionId: string }>;
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const { id, collectionId } = await params;
  const collection = await extensionCollection("english", collectionId);
  if (!collection) notFound();
  const { q } = await searchParams;
  const initial = collection.questions.find(row => row.id === q)?.id;
  return <EnglishPractice key={`${id}:${collectionId}`} subjectId={id} collection={collection} initial={initial} />;
}
