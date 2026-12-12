export type AnnualSubject = "chinese" | "english";
export type AnnualTable = {
  kind: "table";
  headers: string[];
  rows: string[][];
  practice?: "words" | "dictation" | "recitation";
};
export type AnnualBlock =
  | { kind: "heading" | "paragraph"; text: string }
  | { kind: "point" | "question" | "answer" | "source"; label: string; text: string }
  | { kind: "figure"; id: string }
  | AnnualTable;
export type AnnualSection = {
  slug: string;
  title: string;
  subtitle: string;
  group: string;
  terms: string;
  blocks: AnnualBlock[];
  related?: string[];
};
export type AnnualSectionSummary = Pick<AnnualSection, "slug" | "title" | "subtitle" | "group" | "terms">;
export type AnnualIllustration = { alt: string; width: number; height: number; data: string };
export type AnnualBook = {
  subject: AnnualSubject;
  sections: AnnualSection[];
  illustrations: Record<string, AnnualIllustration>;
};

export const annualSubjects = {
  chinese: { name: "语文", hub: "chinese/six", summary: "课文单元、字词古诗、阅读与习作、综合练习" },
  english: { name: "英语", hub: "english/six-knowledge", summary: "课本单元、语音语法、听说读写、课标二级词表" },
} as const;

export function annualKnowledgePath(subjectId: string, subject: AnnualSubject) {
  const path = subject === "english" ? "english/six-knowledge" : "chinese/annual-knowledge";
  return `/subjects/${encodeURIComponent(subjectId)}/${path}`;
}
