import type {
  ExamField,
  ExamGrid,
  ExamQuestion,
  GridPoint,
} from "@/lib/math-final-exams";
import type { PaperKey } from "../math-final-grading";
import { grid } from "./figures";
export type V = number | string;
export type Part = {
  label: string;
  v: string;
  unit: string;
  kind: ExamField["kind"];
  options?: string[];
};
export type Task = {
  stem: string;
  parts: Part[];
  solution: string;
  figure?: string;
  grid?: ExamGrid;
  model?: string;
  traps?: V[];
};
export type Recipe = { name: string; mode: string; make: (i: number) => Task };
export const round = (v: number) => Math.round(v * 1e6) / 1e6;
export const str = (v: V) => String(typeof v === "number" ? round(v) : v);
export const gcd = (a: number, b: number): number =>
  b ? gcd(b, a % b) : Math.abs(a);
export function frac(a: number, b: number) {
  const d = gcd(a, b);
  return b === d ? String(a / d) : a / d + "/" + b / d;
}
export const part = (
  label: string,
  v: V,
  unit = "",
  kind: Part["kind"] = "number",
): Part => ({ label, v: str(v), unit, kind });
export function N(
  stem: string,
  value: V,
  unit: string,
  solution: string,
  figure?: string,
  traps?: V[],
  label = "答案",
): Task {
  return { stem, parts: [part(label, value, unit)], solution, figure, traps };
}
export const M = (
  stem: string,
  parts: Part[],
  solution: string,
  figure?: string,
): Task => ({ stem, parts, solution, figure });
export function C(
  stem: string,
  options: string[],
  solution: string,
  figure?: string,
): Task {
  return M(
    stem,
    [{ ...part("选择答案", options[0], "", "choice"), options }],
    solution,
    figure,
  );
}
export function draw(
  stem: string,
  points: Record<string, GridPoint>,
  edges: [string, string][],
  answer: Record<string, GridPoint>,
  solution: string,
): Task {
  return {
    ...M(
      stem + " 可点图中格点，也可输入数对。",
      Object.entries(answer).map(([label, p]) =>
        part(label, p.join(","), "", "point"),
      ),
      solution,
      grid(points, edges),
    ),
    grid: { points, edges, circle: false },
    model: grid(points, edges, answer),
  };
}
export const R = (
  name: string,
  mode: string,
  make: Recipe["make"],
): Recipe => ({ name, mode, make });
export function mix<T>(items: T[], seed: number) {
  const out = [...items];
  let x = seed + 1;
  for (let i = out.length - 1; i > 0; i--) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((x / 4294967296) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
function distractors(p: Part, traps: V[]) {
  const v = p.v,
    options = new Set([v]);
  const [a, b] = v.split("/").map(Number),
    n = b ? a / b : a;
  const add = (x: V) => {
    const s = str(x);
    const [u, d] = s.split("/").map(Number),
      y = d ? u / d : u;
    if (
      !Number.isFinite(y) ||
      y < 0 ||
      s.length > 10 ||
      (p.unit === "%" && n <= 100 && y > 100) ||
      [...options].some((z) => {
        const [k, j] = z.split("/").map(Number);
        return Math.abs((j ? k / j : k) - y) < 1e-7;
      })
    )
      return;
    options.add(s);
  };
  traps.forEach(add);
  if (b)
    [frac(b, a || 1), frac(a + 1, b), frac(a, b + 1), frac(a + 2, b)].forEach(
      add,
    );
  const step = Number.isInteger(n)
    ? 1
    : 10 ** -Math.min(3, v.split(".")[1]?.length || 1);
  [
    n * 2,
    n / 2,
    n + step,
    n - step,
    n * 10,
    n + 2 * step,
    n - 2 * step,
    1,
    3,
    5,
    7,
  ].forEach(add);
  return [...options].slice(0, 4);
}
export function present(
  t: Task,
  num: number,
  choice: boolean,
  seed: number,
): { question: ExamQuestion; key: PaperKey } {
  const values: string[] = [],
    answers: string[] = [];
  const fields = t.parts.map((p, index): ExamField => {
    const id = "q" + num + "_" + index;
    if (choice || p.options) {
      const opts = mix(
        p.options ?? distractors(p, t.traps ?? []),
        seed + index * 771,
      );
      const options = opts.map((s, j) => ({
        value: "ABCD"[j],
        html: s + p.unit,
      }));
      const v = options[opts.indexOf(p.v)].value;
      values.push(v);
      answers.push(v + "．" + p.v + p.unit);
      return { id, label: "选择答案", kind: "choice", options };
    }
    values.push(p.v);
    answers.push((t.parts.length > 1 ? p.label + " = " : "") + p.v + p.unit);
    return { id, label: p.label, kind: p.kind, unit: p.unit || undefined };
  });
  const question: ExamQuestion = {
    stem: t.stem,
    figure: t.figure,
    fields,
    grid: t.grid,
  };
  const key: PaperKey = {
    values,
    answer: answers.join("，"),
    explanation: t.solution,
    figure: t.model,
  };
  return { question, key };
}
export function context(i: number, words: string) {
  const w = words.split(" ");
  return w[i % w.length];
}
// Modes: difficulty 1–3 or X (optional only), then a combination of calculation,
// diagram, investigation, application or drawing. A single numeric field can also be a choice.
export const pct = (x: number, p: number) => round((x * p) / 100);
export const rates = [
  20, 25, 40, 50, 60, 75, 80, 30, 45, 65, 35, 55, 70, 15, 85, 90, 10, 5, 95,
];
export const rate = (i: number) => rates[i % rates.length];
