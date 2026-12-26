import "server-only";
import type { LessonPoint, PointIndex, ReviewUnit } from "../types";
import { firstHalf } from "../units-1-4";
import { secondHalf } from "../units-5-8";
import * as u1 from "./unit-1";
import * as u2 from "./unit-2";
import * as u3 from "./unit-3";
import * as u4 from "./unit-4";
import * as u5 from "./unit-5";
import * as u6 from "./unit-6";
import * as u7 from "./unit-7";
import * as u8 from "./unit-8";

const sources = [u1, u2, u3, u4, u5, u6, u7, u8];

// All references are one-based within the unit. Bank numbers survive revisions
// of the live question IDs. A dash means there is only the new inline exercise.
function numbers(value: string) {
  if (value === "-") return [];
  return value.split(",").flatMap(part => {
    if (!/^\d+(-\d+)?$/.test(part)) throw new Error("Invalid reference " + part);
    const [first, last = first] = part.split("-").map(Number);
    if (first < 1 || last < first || last > 150) throw new Error("Invalid range " + part);
    return Array.from({ length: last - first + 1 }, (_, i) => first + i);
  });
}

function parseUnit(unit: ReviewUnit) {
  const { default: source, vocabulary, topics } = sources[unit.id - 1];
  const words = [...unit.words, ...unit.chunks];
  const points = source.trim().split("\n").map((line, index) => {
    const fields = line.split("|").map(field => field.trim());
    const [category, title, bank, steps, rule, example, meaning, prompt, choices, why] = fields;
    if (fields.length !== 10 || fields.some(field => !field)) throw new Error("Missing content in " + unit.title + " #" + (index + 1));
    // The first authored choice is correct. Rotate it to a stable, varied position
    // so a retry or a refresh never changes the meaning of a selected choice.
    const options = choices.split("~").map(choice => choice.trim());
    const answer = Array.from(prompt).reduce((n, c) => (n + c.charCodeAt(0)) % 3, unit.id);
    options.splice(answer, 0, options.shift()!);
    return {
      number: index + 1, category, title, rule, example, meaning, prompt, options, answer, why,
      terms: words.filter((_, i) => vocabulary[i] === index + 1),
      references: numbers(bank), steps: numbers(steps),
    };
  });
  const index: PointIndex = {
    titles: points.map(p => p.title), vocabulary,
    keywords: points.map(p => [p.category, p.title, ...p.terms.flat()].join(" ")),
    steps: unit.steps.map((_, i) => points.findIndex(p => p.steps.includes(i + 1)) + 1),
    ...topics,
  };
  return { id: unit.id, title: unit.title, theme: unit.theme, points, index };
}

export const catalogue = [...firstHalf, ...secondHalf].map(parseUnit);

export function attachPractice(unit: typeof catalogue[number], questions: LessonPoint["practice"]): LessonPoint[] {
  const byNumber = new Map(questions.map(q => [q.number, q]));
  return unit.points.map(({ references, ...point }) => ({
    ...point,
    practice: references.map(n => {
      const ref = byNumber.get(n);
      if (!ref) throw new Error("Unknown English exercise in " + unit.title + " #" + n);
      return { id: ref.id, number: n, kind: ref.kind };
    }),
  }));
}
