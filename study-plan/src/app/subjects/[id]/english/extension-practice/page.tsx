import { EnglishPracticeDirectory } from "./directory";
import { extensionManifest } from "@/server/extension-practice/bank";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EnglishPracticeDirectory key={id} subjectId={id} manifest={await extensionManifest("english")} />;
}
