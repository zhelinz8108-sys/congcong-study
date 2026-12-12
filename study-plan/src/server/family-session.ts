import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import {
  FAMILY_ACCESS_COOKIE,
  STUDENT_PROFILE_COOKIE,
  parseStudentProfileCookie,
  verifyFamilyAccessToken,
} from "@/lib/family-access";

// React's cache is scoped to this render request. Never persist a family's session across requests.
export const getFamilySession = cache(async () => {
  const jar = await cookies();
  return {
    access: verifyFamilyAccessToken(jar.get(FAMILY_ACCESS_COOKIE)?.value),
    profile: parseStudentProfileCookie(jar.get(STUDENT_PROFILE_COOKIE)?.value),
  };
});
