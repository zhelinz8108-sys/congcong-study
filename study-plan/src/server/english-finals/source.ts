import "server-only";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import edition from "@/data/english-source-finals.json";
import type { EnglishPaper, Explanation } from "@/lib/english-finals";
import { decryptEnglishSixKnowledge } from "../english-six-knowledge-envelope";

export const sourceSummaries = edition.papers;

type Item = {
  id: number; qid: string; stem: string; options: string[]; points: number;
  unit: number; sourceId: string; sourceTitle: string; page: number;
  answer: string; variants: string[]; why: string;
};
type Section = { title: string; instruction: string; passage: string; items: Item[] };
type SourceBook = { papers: (typeof edition.papers[number] & { sections: Section[] })[] };
let book: SourceBook | undefined;

// Keep the authored snapshot independent of subsequent corrections to the exercise
// bank. The directory and all older papers can load without opening this file.
function openSourceBook(): SourceBook {
  if (book) return book;
  const bytes = readFileSync(path.join(process.cwd(), "content/english-finals/source.encrypted.json"));
  const value = decryptEnglishSixKnowledge(JSON.parse(bytes.toString("utf8")), process.env.HOLIDAY_MATH_700_KEY?.trim() ?? "");
  if (createHash("sha256").update(JSON.stringify(value)).digest("hex") !== edition.sha256)
    throw new Error("English source questions do not match this edition");
  return book = value as SourceBook;
}

export function sourceExam(number: number) {
  const data = openSourceBook().papers[number - 41];
  if (!data || data.number !== number) throw new Error("Unknown English source exam");
  const key: Omit<Explanation, "correct">[] = [];
  const paper: EnglishPaper = {
    number, title: data.title, focus: data.focus,
    sections: data.sections.map(({ title, instruction, passage, items }) => ({
      title, instruction, passage,
      bank: title === "补全对话" ? items[0].options : [],
      questions: items.map(({ id, stem, options, points, answer, variants, why, unit, sourceTitle, sourceId, page }) => {
        key.push({
          answers: [answer, ...variants], why, point: "", lesson: title, script: "",
          source: { unit, title: sourceTitle, page,
            href: `/six/resource/${sourceId}?mode=source&unit=${unit}&page=${page}` },
        });
        return { id, stem, options, points };
      }),
    })),
  };
  return { paper, key, solution: { scripts: [], model: "", tip: "", point: "" } };
}
