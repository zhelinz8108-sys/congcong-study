import { getFamilySession } from "@/server/family-session";
import { directory, knowledge } from "@/server/english-six-b/course";
import type { EnglishSixKnowledgeBlock } from "@/lib/english-six-knowledge";
import SpringGuide from "./guide";

export const metadata = { title: "六下英语知识点总结 · 译林版" };

// Index the existing lesson text only. Practice answers never enter the guide.
function words(block: EnglishSixKnowledgeBlock) {
  if (block.kind === "heading") return block.text;
  const runs = block.kind === "table" ? block.rows.flat() :
    block.kind === "callout" ? block.paragraphs : [block.runs];
  return runs.map(line => line.map(run => run.text).join("")).join(" ");
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  if (!(await getFamilySession()).access.allowed) return null;
  const { id } = await params;
  const units = directory.map(({ number, label, title, subtitle }) => ({
    number, label, title, subtitle,
    sections: knowledge(number).sections.map(({ id, title, blocks }) => ({
      id, title, terms: blocks.map(words).join(" "),
    })),
  }));
  return <SpringGuide subjectId={id} units={units} />;
}
