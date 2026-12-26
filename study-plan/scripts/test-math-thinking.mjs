import assert from "node:assert/strict";
import { loadHolidayTestModule as load } from "./holiday-math-test-utils.mjs";
const { bank, evaluate, prompt, readValues, ResponseError } = await load("src/server/math-thinking/bank.ts");
const { tracks, levelAt, letters, needsWork } = await load("src/lib/math-thinking.ts");

const questions = Object.values(bank).flat();
assert.equal(questions.length, 100);
assert.deepEqual(
  Object.keys(bank),
  tracks.map((t) => t.id),
);
for (const key of ["title", "stem"]) assert.equal(new Set(questions.map((p) => p[key])).size, 100);
let diagrams = 0,
  solutions = 0,
  manual = 0,
  fields = 0;
const kinds = new Set();
for (const [track, set] of Object.entries(bank)) {
  assert.equal(set.length, 20);
  assert.deepEqual(
    [0, 1, 2].map((level) => set.filter((_, i) => levelAt(i) === level).length),
    [6, 8, 6],
  );
  for (const p of set) {
    const label = track + " / " + p.title;
    assert.ok(
      p.title && p.stem && p.hint && p.trap && p.steps.length >= 3 && p.steps.every((s) => s.trim()),
      label,
    );
    assert.ok(p.fields.length, label);
    const student = prompt(p);
    for (const key of ["steps", "accept", "trap", "rubric", "solutionFigure"]) assert.ok(!(key in student), label);
    if (track === "geometry") assert.ok(p.figure && p.solutionFigure && p.figure !== p.solutionFigure, label);
    if (/图中|如图|阴影|格点|偏[东西南北]|平移|图上|图示/.test(p.stem)) assert.ok(p.figure, label);
    if (p.figure) diagrams++;
    if (p.solutionFigure) solutions++;
    for (const svg of [p.figure, p.solutionFigure].filter(Boolean)) {
      assert.match(svg, /^<svg\b[^>]*viewBox="0 0 \d+ \d+"[^>]*aria-label="[^"]+"/, label);
      assert.ok(svg.endsWith("</svg>"), label);
      assert.doesNotMatch(
        svg,
        /<script|<image|<foreignObject|<iframe|<style|href=|\son\w+=|javascript:|NaN|undefined|Infinity/i,
        label,
      );
    }
    for (const [i, f] of p.fields.entries()) {
      fields++;
      kinds.add(f.kind ?? "number");
      assert.ok(f.label && f.answer.trim() && !("answer" in student.fields[i]), label);
      if (f.options) {
        assert.ok(f.options.length >= 2 && f.options.length <= letters.length, label);
        assert.equal(new Set(f.options).size, f.options.length, label);
        const invalid = p.fields.map((g) => g.answer);
        invalid[i] = "A,A";
        assert.throws(() => readValues(p, invalid), ResponseError, label);
      }
    }
    const v = readValues(
      p,
      p.fields.map((f) => f.answer),
    );
    const result = evaluate(p, v, v, 1, null);
    assert.ok(!result.mark.checks.includes(false), label);
    const writing = p.fields.some((f) => f.kind === "open");
    assert.equal(!!p.rubric, writing, label);
    assert.equal(result.outcome, writing ? "pending" : "right", label);
    assert.equal(needsWork(result.outcome), writing);
    if (writing) {
      manual++;
      assert.ok(p.rubric.length >= 2, label);
      assert.equal(evaluate(p, v, v, 2, "mastered").outcome, "mastered");
      assert.equal(evaluate(p, v, v, 2, "review").outcome, "review");
    }
    for (const invalid of [null, [], [...v, "0"], ["", ...v.slice(1)], ["\0", ...v.slice(1)]])
      assert.throws(() => readValues(p, invalid), ResponseError, label);
  }
}
assert.ok(kinds.size >= 6 && diagrams >= 62 && solutions >= 27);
assert.equal(manual, 24);
function score(p, input) {
  const v = readValues(p, input.map(String));
  return evaluate(p, v, v, 1, null).outcome;
}
const { open, geometry, traps } = bank;
for (const [n, valid, invalid] of [
  [1, [8, 4, 32], [6, 6, 36]],
  [3, [28, 8], [24, 12]],
  [5, [16, 2, 1, 19], [16, 2, 2, 20]],
  [8, [3, 1, 8, 810], [3, 1, 2, 810]],
  [12, [2, 8, 84], [2, 8, 78]],
  [14, [10, 280, 10], [10, 290, 0]],
  [15, [1, 10, 5, 5], [4, 5, 1, 7]],
  [16, [4, 4, 0, 4], [5, 4, 1, 4]],
  [20, [8, 8, 2, 9], [8, 8, 2, 11]],
]) {
  assert.equal(score(open[n - 1], valid), "right", n + " valid");
  assert.equal(score(open[n - 1], invalid), "review", n + " invalid");
}
for (let col = 0; col <= 8; col++)
  for (let row = 0; row <= 6; row++)
    assert.equal(score(open[5], [col, row]), [1, 5].includes(row) ? "right" : "review");
assert.equal(score(open[0], ["８米", "4", "32 平方米"]), "right");
assert.throws(() => score(open[5], ["2.5", 1]), ResponseError);
assert.equal(score(geometry[0], ["120/2", "97.0"]), "right");
assert.throws(() => score(geometry[0], ["1/0", 97]), ResponseError);
assert.equal(score(traps[4], ["4∶5", "５：４"]), "right");
assert.equal(score(traps[4], ["8∶10", "５：４"]), "review");
const mixed = open[6];
const first = readValues(mixed, ["100", "只知道一份。"]);
assert.equal(evaluate(mixed, first, first, 2, "mastered").outcome, "review");
const retry = evaluate(mixed, readValues(mixed, ["120", "24×5；24÷(1/5)"]), first, 3, null);
assert.deepEqual(retry.first, first);
assert.equal(retry.outcome, "pending");
console.log("Math thinking verified.", {
  questions: questions.length,
  fields,
  manual,
  diagrams,
  solutions,
  kinds: [...kinds],
});
