import "server-only";
import type { Series } from "@/lib/six-lower";
import type { ExamPaper } from "../math-final-grading";
import { recipes } from "./recipes";
import { present, C, part, type Task } from "./items";
import edition from "./edition.json";
import previous from "./edition-v2.json";
import updates from "./edition-v3.json";
import * as figures from "./figures";
import { compare } from "./compare";
const diagrams = { ...figures, compare };

export function legacySkills(topic: number) {
  return edition.practice[topic - 1].map(([t, j]) => recipes[t][j].name);
}
export function getLegacyBook(
  series: Series,
  book: number,
  item = 0,
): ExamPaper {
  const indices = edition[series][book - 1];
  const entries = series === "practice" ? [indices[item - 1]] : indices;
  const rows = entries.map(([t, j, k], idx) => {
    const task = recipes[t][j].make(k);
    const choice =
      series !== "practice"
        ? idx < 12
        : item % 4 === 1 &&
          task.parts.length === 1 &&
          task.parts[0].kind === "number" &&
          !task.parts[0].v.startsWith("-");
    return present(
      task,
      series === "practice" ? item : idx + 1,
      choice,
      100003 * book + idx * 7351 + k * 17737 + j * 97,
    );
  });
  return {
    questions: rows.map((v) => v.question),
    keys: rows.map((v) => v.key),
  };
}

// Only the server expands the source descriptors into fields and answer keys.
// V1 remains immutable so submitted work and old tabs keep their grading keys.
type Entry = {
  t: number;
  name: string;
  recipe?: number[];
  stem?: string;
  solution?: string;
  answer?: string;
  unit?: string;
  options?: string[];
  parts?: string[][];
  fig?: unknown[];
};
type Bank = Record<Series, Entry[][]>;
const prior = previous as Bank;
const bank: Bank = {
  practice: prior.practice.map((rows) => rows.slice()),
  midterm: prior.midterm,
  final: prior.final.map((rows) => rows.slice()),
};
for (const { series, book, item, entry } of updates) {
  bank[series as Series][book - 1][item - 1] = entry as Entry;
}

function expand(row: Entry): Task {
  if (row.recipe) {
    const [j, k] = row.recipe;
    return recipes[row.t][j].make(k);
  }
  const { stem, solution, options } = row;
  if (!stem || !solution) throw new Error("Incomplete six-lower item");
  let figure: string | undefined;
  if (row.fig) {
    const [name, ...args] = row.fig;
    const render = diagrams[name as keyof typeof diagrams];
    figure = Reflect.apply(render, undefined, args);
  }
  if (options) return C(stem, options, solution, figure);
  const inputs = row.parts ?? [["答案", row.answer!, row.unit ?? ""]];
  const parts = inputs.map(([label, value, unit]) =>
    part(
      label,
      value,
      unit,
      value.includes(":")
        ? "simplestRatio"
        : value.includes(",")
          ? "point"
          : "number",
    ),
  );
  return { stem, solution, figure, parts };
}
export function skills(topic: number) {
  return bank.practice[topic - 1].map((row) => row.name);
}
export function getBook(series: Series, book: number, item = 0): ExamPaper {
  return renderBook(bank, series, book, item);
}
export function priorSkills(topic: number) {
  return prior.practice[topic - 1].map((row) => row.name);
}
export function getPriorBook(
  series: Series,
  book: number,
  item = 0,
): ExamPaper {
  return renderBook(prior, series, book, item);
}
function renderBook(
  edition: Bank,
  series: Series,
  book: number,
  item: number,
): ExamPaper {
  const group = edition[series][book - 1];
  const practice = series === "practice";
  const entries = practice ? [group[item - 1]] : group;
  const rows = entries.map((entry, index) => {
    const task = expand(entry);
    const num = practice ? item : index + 1;
    const choice = practice
      ? num % 5 === 1 &&
        task.parts.length === 1 &&
        task.parts[0].kind === "number" &&
        !task.parts[0].v.startsWith("-")
      : num <= 12;
    return present(
      task,
      num,
      choice,
      book * 100003 + num * 17737 + entry.t * 103,
    );
  });
  return {
    questions: rows.map((row) => row.question),
    keys: rows.map((row) => row.key),
  };
}
