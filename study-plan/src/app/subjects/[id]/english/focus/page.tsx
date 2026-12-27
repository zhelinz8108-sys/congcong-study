import { getFamilySession } from "@/server/family-session";
import { loadBooks } from "@/server/english-focus/storage";
import { dayOf, focusList, stats } from "@/lib/english-focus";
import { Directory } from "./directory";

export const metadata = { title: "专项突破 · 译林六上英语" };
export default async function FocusHome({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { access, profile } = await getFamilySession();
  if (!access.allowed) return null;
  const { id } = await params;
  const { tab } = await searchParams;
  const books = await loadBooks(profile.id);
  const day = dayOf();
  const summaries = Object.fromEntries(focusList.map(({ id }) => [id, stats(books[id] ?? {}, day)]));
  return <Directory key={profile.id} subject={id} initial={tab} summaries={summaries} />;
}
