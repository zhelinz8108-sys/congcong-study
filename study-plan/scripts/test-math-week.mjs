import assert from "node:assert/strict";
import { loadHolidayTestModule as load } from "./holiday-math-test-utils.mjs";
const { lessons } = await load("src/server/math-thinking/lessons.ts");
const { bank, prompt, readValues, evaluate, ResponseError } = await load("src/server/math-thinking/bank.ts");
const { week, getDay, getLesson, phase, skills, revisitExamples, dayProgress, dailyMinutes } =
  await load("src/lib/math-week.ts");
assert.equal(week.length, 7);
assert.equal(Object.keys(lessons).length, 12);
assert.equal(dailyMinutes, 35);
assert.equal(getLesson("traps").id, "traps");
assert.equal(getDay("traps"), undefined);
for (const invalid of ["day0", "day8", "day01", "week", "__proto__", 1, undefined])
  assert.equal(getLesson(invalid), undefined);
const titles = new Set();
const stems = new Set(
  Object.values(bank)
    .flat()
    .map((q) => q.stem),
);
let fields = 0,
  illustrations = 0,
  solutions = 0,
  writing = 0;
for (const [index, d] of week.entries()) {
  const items = lessons[d.id];
  assert.equal(d.id, "day" + (index + 1));
  assert.equal(items.length, 10);
  assert.equal(getLesson(d.id).title, d.title);
  assert.deepEqual(
    ["热身", "重点练习", "综合挑战"].map((name) => items.filter((_, i) => phase(i) === name).length),
    [2, 5, 3],
  );
  const kinds = new Set();
  const rows = {};
  for (const [item, q] of items.entries()) {
    const label = d.id + "." + (item + 1) + " " + q.title;
    assert.ok(q.title && q.stem && !titles.has(q.title) && !stems.has(q.stem), label);
    titles.add(q.title);
    stems.add(q.stem);
    assert.ok(q.hint && q.trap && q.steps.length >= 3 && q.steps.every((s) => s.trim().length > 4), label);
    const view = prompt(q);
    for (const key of ["steps", "trap", "rubric", "accept", "solutionFigure"])
      assert.ok(!(key in view), label);
    if ([2, 3, 4].includes(index) || /如图|图中|看图|阴影|方格|图上|数对|直径|半径|偏[东西南北]/.test(q.stem))
      assert.ok(q.figure, label);
    if (q.figure) illustrations++;
    if (q.solutionFigure) solutions++;
    for (const svg of [q.figure, q.solutionFigure].filter(Boolean)) {
      assert.match(svg, /^<svg [^>]*viewBox="0 0 360 \d+"[^>]*aria-label="[^"]+"/, label);
      assert.ok(svg.endsWith("</svg>"), label);
      assert.doesNotMatch(
        svg,
        /<script|<image|<foreignObject|<iframe|<style|href=|\son\w+=|javascript:|NaN|undefined|Infinity/i,
        label,
      );
    }
    const manual = q.fields.some((f) => f.kind === "open");
    assert.equal(!!q.rubric, manual, label);
    if (manual) {
      assert.ok(q.rubric.length >= 2, label);
      writing++;
    }
    const answers = readValues(
      q,
      q.fields.map((f) => f.answer),
    );
    assert.throws(() => readValues(q, answers.slice(1)), ResponseError, label);
    const mark = evaluate(q, answers, answers, 1, null);
    assert.equal(mark.outcome, manual ? "pending" : "right", label);
    assert.ok(!mark.mark.checks.includes(false), label);
    rows[item] = manual ? evaluate(q, answers, answers, 2, "mastered") : mark;
    assert.equal(dayProgress(rows, 10).revisit, 0, label);
    assert.equal(dayProgress(rows, 10).next, item === 9 ? undefined : item + 1);
    for (const [j, f] of q.fields.entries()) {
      fields++;
      assert.ok(f.label && f.answer.trim() && !("answer" in view.fields[j]), label);
      kinds.add(f.kind ?? "number");
      if (f.options) {
        assert.equal(f.options.length, new Set(f.options).size, label);
        assert.ok(f.options.length >= 2 && f.options.length <= 8, label);
        const invalid = answers.slice();
        invalid[j] = "A,A";
        assert.throws(() => readValues(q, invalid), ResponseError, label);
      }
      if (f.kind === "open") continue;
      const wrong = answers.slice();
      wrong[j] = f.options
        ? answers[j] === "A"
          ? "B"
          : "A"
        : f.kind === "point"
          ? "(98,99)"
          : f.kind === "simplestRatio"
            ? "98:97"
            : "999999";
      const failed = evaluate(q, readValues(q, wrong), wrong, 1, null);
      assert.equal(failed.outcome, "review", label);
      assert.equal(failed.mark.checks[j], false, label);
      assert.equal(dayProgress({ ...rows, [item]: failed }, 10).firstReview, item, label);
      const corrected = evaluate(q, answers, wrong, 2, null);
      assert.deepEqual(corrected.first, wrong);
    }
  }
  assert.ok(kinds.size >= 3, d.id);
  assert.equal(kinds.has("open"), index < 6, d.id);
}
assert.deepEqual(
  skills.flatMap((s) => s.items).sort((a, b) => a - b),
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
);
assert.equal(revisitExamples.length, lessons.day7.length);
for (const [day, q] of revisitExamples) assert.ok(day < 7 && lessons["day" + day][q - 1]);
assert.ok(illustrations >= 50 && solutions >= 32);
assert.deepEqual(
  lessons.day7[6].fields.map((f) => Number(f.answer)),
  [(4800 / 60) * 4, (8400 / 60) * 4],
);
assert.deepEqual(
  lessons.day7[8].fields.map((f) => Number(f.answer)),
  [10, 2 * 3.14 * 25, 24 * 10 - 2 * 3.14 * 25],
);
const costs = [];
for (let a = 0; a <= 3; a++)
  for (let b = 0; b <= 4; b++)
    if (24 * a + 15 * b >= 57) costs.push([a, b, 190 * a + 130 * b, 24 * a + 15 * b - 57]);
costs.sort((a, b) => a[2] - b[2]);
assert.ok(costs[0][2] < costs[1][2]);
assert.deepEqual(
  lessons.day7[9].fields.map((f) => Number(f.answer)),
  costs[0],
);
console.log("Math training week verified.", {
  questions: titles.size,
  fields,
  illustrations,
  solutions,
  writing,
});
