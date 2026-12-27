import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import {
  FAMILY_ACCESS_COOKIE,
  STUDENT_PROFILE_COOKIE,
  parseStudentProfileCookie,
  verifyFamilyAccessToken,
} from "@/lib/family-access";
import { dayProgress, getDay } from "@/lib/math-week";
import { weeklyBank } from "@/server/math-week/bank";
import { prompt } from "@/server/math-thinking/bank";
import { history } from "@/server/math-thinking/progress";
import Practice from "../../thinking/[topic]/Practice";

export const metadata = { title: "每日练习 · 七天数学专项训练" };
export const viewport = { width: "device-width", initialScale: 1, maximumScale: 5 };

export default async function DayPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; topic: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const jar = await cookies();
  if (!verifyFamilyAccessToken(jar.get(FAMILY_ACCESS_COOKIE)?.value).allowed) return null;
  const { id, topic } = await params;
  const day = getDay(topic);
  if (!day) notFound();
  const student = parseStudentProfileCookie(jar.get(STUDENT_PROFILE_COOKIE)?.value).id;
  const prompts = weeklyBank[day.id].map(prompt);
  const rows = (await history(student, day.id))[day.id] ?? {};
  const q = Number((await searchParams).q);
  const start =
    Number.isInteger(q) && q >= 1 && q <= prompts.length ? q - 1 : dayProgress(rows, prompts.length).start;
  return (
    <Practice
      key={student + ":" + topic}
      student={student}
      topic={day.id}
      initial={rows}
      prompts={prompts}
      start={start}
      directory={"/subjects/" + encodeURIComponent(id) + "/math/week"}
    />
  );
}
