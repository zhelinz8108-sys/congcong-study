import { notFound } from "next/navigation";
import { getFamilySession } from "@/server/family-session";
import { loadBooks } from "@/server/english-focus/storage";
import { feedback, forStudent, moduleFor } from "@/server/english-focus/bank";
import { focusTitle, dayOf } from "@/lib/english-focus";
import { Practice } from "./practice";

export const metadata = { title: "专项练习 · 译林六上英语" };
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; code: string }>;
  searchParams: Promise<{ point?: string; mode?: string }>;
}) {
  const { access, profile } = await getFamilySession();
  if (!access.allowed) return null;
  const { id, code } = await params;
  if (!focusTitle(code)) notFound();
  const { point, mode } = await searchParams;
  const course = moduleFor(code);
  const book = (await loadBooks(profile.id, code))[code] ?? {};
  const start = course.items.findIndex((q) => q.ref === point) + 1;
  return (
    <Practice
      key={[profile.id, code, start, mode].join("/")}
      subject={id}
      code={code}
      profile={profile.id}
      lesson={forStudent(code, course)}
      initialBook={book}
      initialKeys={feedback(course, book)}
      day={dayOf()}
      start={start}
      mode={mode}
      fromExam={typeof point === "string"}
    />
  );
}
