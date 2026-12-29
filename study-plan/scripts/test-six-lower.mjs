import assert from "node:assert/strict";
import { loadHolidayTestModule as load } from "./holiday-math-test-utils.mjs";
import { readFileSync } from "node:fs";
const { getBook } = await load("src/server/six-lower/books.ts");
const { gradeExam, cleanExamValues } = await load(
  "src/server/math-final-grading.ts",
);
const { recipes } = await load("src/server/six-lower/recipes.ts");
const edition = JSON.parse(
  readFileSync("src/server/six-lower/edition.json", "utf8"),
);
const seen = new Set(),
  names = new Set(),
  totals = [],
  all = [];
let figures = 0,
  drawing = 0;
for (const [s, books] of Object.entries(edition)) {
  const practice = s === "practice";
  assert.equal(books.length, practice ? 7 : 20);
  for (const [b, ids] of books.entries()) {
    const group = new Set(),
      count = Array(7).fill(0),
      difficulty = [0, 0, 0, 0];
    assert.equal(ids.length, practice ? 100 : 50);
    const full = practice ? undefined : getBook(s, b + 1),
      values = {};
    for (const [idx, [t, j, k]] of ids.entries()) {
      const paper = full ?? getBook(s, b + 1, idx + 1);
      const q = paper.questions[practice ? 0 : idx],
        key = paper.keys[practice ? 0 : idx];
      const r = recipes[t][j],
        meta = [s, b + 1, idx + 1, r.name, k].join(" ");
      if (practice) {
        assert.equal(t, b);
        names.add(r.name);
        assert.equal(
          idx < 30 ? "1" : idx < 60 ? "2" : idx < 85 ? "3" : r.mode[0],
          r.mode[0],
        );
        if (idx >= 85) assert.match(r.mode, /^[X3]/);
      } else {
        assert.ok(!group.has(r.name), meta);
        assert.ok(!r.mode.startsWith("X"), meta);
        assert.equal(idx < 12, !!q.fields[0].options, meta);
        if (idx >= 38 && idx < 43) assert.ok(q.figure, meta);
        if (idx === 38) assert.ok(q.grid, meta);
      }
      group.add(r.name);
      count[t]++;
      difficulty[Number(r.mode[0]) || 0]++;
      const text = q.stem + "|" + (q.figure || "");
      assert.ok(!seen.has(text), meta);
      seen.add(text);
      if (q.figure) figures++;
      if (q.grid) {
        drawing++;
        assert.ok(key.figure);
      }
      assert.ok(key.explanation.length >= 32, meta);
      assert.doesNotMatch(
        JSON.stringify([q, key]),
        /undefined|Infinity|NaN|<script|[.]\d{8}|null\]/,
        meta,
      );
      assert.equal(q.fields.length, key.values.length);
      const ans = {};
      for (const [f, field] of q.fields.entries()) {
        assert.ok(!(field.id in values));
        ans[field.id] = key.values[f];
        if (field.options) {
          assert.equal(field.options.length, 4, meta);
          assert.equal(new Set(field.options.map((o) => o.html)).size, 4, meta);
        }
      }
      all.push(
        [
          meta,
          q.stem,
          key.answer,
          key.explanation,
          q.figure?.replace(/<[^>]*>/g, " ").replace(/ +/g, " "),
        ].join(" | "),
      );
      if (practice) {
        assert.equal(
          gradeExam(paper, cleanExamValues(paper.questions, ans, true)).score,
          2,
          meta,
        );
      } else Object.assign(values, ans);
    }
    if (full) {
      assert.equal(
        gradeExam(full, cleanExamValues(full.questions, values, true)).score,
        100,
      );
      assert.throws(() => cleanExamValues(full.questions, {}, true));
      assert.throws(() =>
        cleanExamValues(full.questions, { ...values, forged: "a" }, true),
      );
      assert.equal(
        count.filter(Boolean).length,
        s === "final" ? 7 : b < 6 ? 2 : b < 12 ? 3 : 4,
      );
      totals.push([s, b + 1, count.join("/"), difficulty.slice(1).join("/")]);
    }
  }
}
assert.equal(seen.size, 2700);
assert.deepEqual(
  [...names].sort(),
  recipes
    .flat()
    .map((r) => r.name)
    .sort(),
);
if (process.argv.includes("--inventory")) console.log(all.join("\n"));
else
  console.log({
    total: seen.size,
    skills: names.size,
    figures,
    drawing,
    totals,
  });
