import { notFound, redirect } from "next/navigation";
import { getFamilySession } from "@/server/family-session";
import { listSubjects } from "@/server/study-catalogue";

export const dynamic = "force-dynamic";

export default async function Page() {
  const session = await getFamilySession();
  if (!session.access.allowed) return null;
  const subject = (await listSubjects()).find(entry => entry.name === "语文");
  if (!subject) notFound();
  redirect("/subjects/" + encodeURIComponent(subject.id) + "/chinese/term-review");
}
