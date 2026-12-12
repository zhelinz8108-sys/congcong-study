import "server-only";
import { brotliDecompressSync } from "node:zlib";
import assets from "@/data/grade-six-reviews.json";
import type { EnglishLockedAnswer, EnglishLockedFeedback } from "@/lib/english-locked-types";
import type { GrammarExercise, GrammarTopic, GrammarTopicRef } from "@/lib/english-six-grammar";
import { readReviewFile } from "./grade-six-reviews";

type ExerciseKey = GrammarExercise & { accepted: string[][]; explanation: string };
type Book = {
  edition: string;
  topics: (Omit<GrammarTopic, "questions"> & { questions: ExerciseKey[] })[];
};

async function loadBook() {
  const pdf = assets.find(entry => entry.id === "pep-six-grammar");
  if (!pdf?.readerSha256) throw new Error("Missing PEP grammar edition");
  const bytes = await readReviewFile({ id: pdf.id + "-reader", sha256: pdf.readerSha256 });
  const book: Book = JSON.parse(brotliDecompressSync(bytes, { maxOutputLength: 2 * 1024 * 1024 }).toString("utf8"));
  if (book.edition !== pdf.sha256 || book.topics.length !== 12) throw new Error("PEP grammar edition mismatch");

  const keys = new Map<string, ExerciseKey>();
  const directory: GrammarTopicRef[] = [];
  const lessons = new Map<string, GrammarTopic>();
  for (const { questions, ...topic } of book.topics) {
    const { id, unit, name, title, pages } = topic;
    const questionIds = questions.map(question => question.id);
    directory.push({ id, unit, name, title, pages, questionIds });
    // Whitelist what may be passed to client components. Answers stay in the grading map.
    const exercises = questions.map(question => {
      const { id, group, prompt, options } = question;
      if (keys.has(id) || question.accepted.length !== (options.length ? 1 : prompt.split("___").length - 1)) {
        throw new Error("Invalid PEP grammar exercise");
      }
      keys.set(id, question);
      return { id, group, prompt, options };
    });
    lessons.set(id, { ...topic, questions: exercises });
  }
  if (lessons.size !== 12 || keys.size !== 257) throw new Error("Incomplete PEP grammar book");
  return { directory, lessons, keys };
}

let current: ReturnType<typeof loadBook> | undefined;
function book() {
  current ??= loadBook().catch(error => { current = undefined; throw error; });
  return current;
}

export async function grammarDirectory() {
  return (await book()).directory;
}

export async function grammarTopic(id: string) {
  return (await book()).lessons.get(id);
}

// Ignore typography, but keep word boundaries (e.g. "goingto" is not "going to").
function normalize(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/[’‘]/g, "'")
    .replace(/[.,!?。，！？]/g, " ").trim().replace(/\s+/g, " ")
    .replace(/\b(did|do|does|is|are|was|were|should)n't\b/g, "$1 not")
    .replace(/\b(can't|can not)\b/g, "cannot")
    .replace(/\bwhat's\b/g, "what is");
}

export async function gradeSixGrammar(id: string, response: EnglishLockedAnswer): Promise<EnglishLockedFeedback> {
  const exercise = (await book()).keys.get(id);
  if (!exercise) throw new Error("语法练习不存在");
  const { options, accepted, explanation } = exercise;
  if (options.length) {
    if (typeof response !== "string" || !/^[ABC]$/.test(response)) throw new Error("请先选择一项");
    const letter = accepted[0][0];
    return { correct: letter === response, answer: letter + ". " + options["ABC".indexOf(letter)], explanation };
  }
  if (!Array.isArray(response) || response.length !== accepted.length ||
      response.some(value => typeof value !== "string" || value.length > 160 || !normalize(value))) {
    throw new Error("请完成本题的所有空");
  }
  const fields = accepted.map((variants, index) => ({
    correct: variants.some(candidate => normalize(candidate) === normalize(response[index])),
    answer: variants[0],
  }));
  const score = fields.filter(field => field.correct).length;
  return {
    correct: score === fields.length, score, total: fields.length, explanation,
    answer: fields.map(field => field.answer).join(" / "),
    fields,
  };
}
