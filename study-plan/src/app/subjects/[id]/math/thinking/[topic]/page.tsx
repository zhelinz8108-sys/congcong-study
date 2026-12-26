import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import {
  FAMILY_ACCESS_COOKIE,
  STUDENT_PROFILE_COOKIE,
  parseStudentProfileCookie,
  verifyFamilyAccessToken,
} from "@/lib/family-access";
import { getTrack } from "@/lib/math-thinking";
import { bank, prompt } from "@/server/math-thinking/bank";
import { history } from "@/server/math-thinking/progress";
import Practice from "./Practice";

export const metadata = { title: "专项练习 · 六上数学" };
export const viewport = { width: "device-width", initialScale: 1, maximumScale: 5 };
export default async function ThinkingTrack({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; topic: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const jar = await cookies();
  if (!verifyFamilyAccessToken(jar.get(FAMILY_ACCESS_COOKIE)?.value).allowed) return null;
  const { id, topic } = await params;
  const track = getTrack(topic);
  if (!track) notFound();
  const student = parseStudentProfileCookie(jar.get(STUDENT_PROFILE_COOKIE)?.value).id;
  const prompts = bank[track.id].map(prompt);
  const rows = (await history(student, track.id))[track.id] ?? {};
  const q = Number((await searchParams).q);
  const start =
    Number.isInteger(q) && q >= 1 && q <= prompts.length
      ? q - 1
      : Math.max(
          0,
          prompts.findIndex((_, i) => !rows[i]),
        );
  return (
    <Practice
      key={student + ":" + topic}
      student={student}
      topic={track.id}
      initial={rows}
      prompts={prompts}
      start={start}
      directory={"/subjects/" + encodeURIComponent(id) + "/math/thinking"}
    />
  );
}
