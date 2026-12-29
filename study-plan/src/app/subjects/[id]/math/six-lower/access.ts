import "server-only";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import {
  FAMILY_ACCESS_COOKIE,
  STUDENT_PROFILE_COOKIE,
  parseStudentProfileCookie,
  verifyFamilyAccessToken,
} from "@/lib/family-access";

export function bookEdition(value?: string | string[]): 1 | 2 {
  if (value === "1") return 1;
  if (value === "2" || value === undefined) return 2;
  notFound();
}

export async function access(id: string) {
  const jar = await cookies();
  if (!verifyFamilyAccessToken(jar.get(FAMILY_ACCESS_COOKIE)?.value).allowed)
    notFound();
  return {
    root: "/subjects/" + encodeURIComponent(id) + "/math/six-lower",
    student: parseStudentProfileCookie(jar.get(STUDENT_PROFILE_COOKIE)?.value)
      .id,
  };
}
