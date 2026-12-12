import "server-only";
import { getFamilySession } from "@/server/family-session";

export async function canReadEnglishSixKnowledge() {
  return (await getFamilySession()).access.allowed;
}
