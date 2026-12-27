import { dayOf, type Book, type Answer, type Entry, type History } from "@/lib/english-focus";
import type { Exercise, Module } from "./bank";

export class InvalidAttempt extends Error {}
export class StaleAttempt extends Error {}
function normal(input: string, literal: boolean) {
  const text = input
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‘’`]/g, "'")
    .replace(/[“”"]/g, "")
    .replace(/\s*[,，、]\s*/g, " ")
    .trim()
    .replace(/[。.!?]+$/g, "")
    .trim()
    .replace(/\s+/g, " ");
  if (literal) return text;
  return text
    .replace(/\blet's\b/g, "let us")
    .replace(/\bwon't\b/g, "will not")
    .replace(/\bcan't\b|\bcan not\b/g, "cannot")
    .replace(/\b(did|do|does|was|were|is|are|could|should)n't\b/g, "$1 not")
    .replace(/\b(i|you|she|he|it|we|they)'ll\b/g, "$1 will")
    .replace(/\bi'm\b/g, "i am")
    .replace(/\b(you|we|they)'re\b/g, "$1 are")
    .replace(/\b(he|she|it|that|what|where|who)'s\b/g, "$1 is");
}

export function mark(q: Exercise, input: string) {
  if (!input.trim()) return false;
  if (q.rubric) return null;
  if (q.options) return input === q.answers[0];
  const literal = /缩写|全称|完整形式|不要缩|不缩/.test(q.stem);
  return q.answers.some((a) => normal(input, literal) === normal(a, literal));
}

// A correction on the same day cannot replace either scheduled recall.
function record(prior: History | undefined, answer: Answer, self: boolean): History {
  const day = dayOf(answer.at);
  let due = prior?.due,
    step = prior?.step;
  if (answer.right === false) {
    due = day + 1;
    step = 1;
  } else if (answer.right && due && day >= due) {
    due = step === 1 ? day + 2 : undefined;
    step = due ? 2 : undefined;
  }
  const count = (prior?.count ?? 0) + (self ? 0 : 1);
  return {
    count,
    first: count === 1 ? answer : prior!.first,
    last: answer,
    missed: !!prior?.missed || answer.right === false,
    due,
    step,
  };
}

export function applyEntries(source: Module, current: Book, rows: Entry[], now: number, test: boolean) {
  if (
    !Array.isArray(rows) ||
    !rows.length ||
    rows.length > 10 ||
    (!test && rows.length !== 1) ||
    new Set(rows.map((r) => r?.id)).size !== rows.length
  )
    throw new InvalidAttempt();
  const next = { ...current };
  for (const row of rows) {
    if (
      !row ||
      !Number.isInteger(row.id) ||
      row.id < 1 ||
      row.id > 30 ||
      typeof row.input !== "string" ||
      row.input.length > 3200
    )
      throw new InvalidAttempt();
    const q = source.items[row.id - 1],
      prior = current[row.id];
    if ((prior?.count ?? 0) !== row.version) throw new StaleAttempt();
    if (row.checks !== undefined) {
      if (
        test ||
        !q.rubric ||
        !prior ||
        prior.last.right !== null ||
        prior.last.input !== row.input ||
        !Array.isArray(row.checks) ||
        row.checks.length !== q.rubric.length ||
        row.checks.some((c) => typeof c !== "boolean")
      )
        throw new InvalidAttempt();
      next[row.id] = record(
        prior,
        { ...prior.last, right: row.checks.every(Boolean), checks: row.checks, at: now },
        true,
      );
    } else {
      const input = row.input.trim();
      if (prior?.last.right === null) throw new StaleAttempt();
      if ((!input && !test) || (input && q.options && !q.options.includes(input))) throw new InvalidAttempt();
      next[row.id] = record(prior, { input, right: mark(q, input), at: now }, false);
    }
  }
  return next;
}
