import { GrammarDirectory } from "@/components/english-six-grammar";
import { canReadEnglishSixKnowledge } from "@/server/english-six-knowledge-access";
import { grammarDirectory } from "@/server/english-six-grammar";

export const metadata = { title: "六年级语法 · 人教 PEP 六上 · 聪聪学习计划" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  if (!await canReadEnglishSixKnowledge()) return null;
  const { id } = await params;
  return <GrammarDirectory subjectId={id} topics={await grammarDirectory()} />;
}
