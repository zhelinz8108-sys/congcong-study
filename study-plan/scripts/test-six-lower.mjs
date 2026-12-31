import assert from "node:assert/strict";
import { loadHolidayTestModule as load } from "./holiday-math-test-utils.mjs";
import { readFileSync } from "node:fs";
const {
  getLegacyBook: getBook,
  getBook: currentBook,
  getPriorBook,
  priorSkills,
  skills,
} = await load("src/server/six-lower/books.ts");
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

// Exercise both editions with the actual API grader. The old key set above must
// keep working for existing attempts. The new edition has its own exact quotas.
const v2 = JSON.parse(
  readFileSync("src/server/six-lower/edition-v2.json", "utf8"),
);
const changes = JSON.parse(
  readFileSync("src/server/six-lower/edition-v3.json", "utf8"),
);
const current = structuredClone(v2);
const revised = new Set();
for (const { series, book, item, entry } of changes) {
  const id = [series, book, item].join("/");
  const before = v2[series][book - 1][item - 1];
  assert.equal(before.t, 4, id);
  assert.equal(before.type, "O", id);
  assert.equal(entry.type, "O", id);
  assert.equal(entry.t, before.t, id);
  assert.ok(!revised.has(id), id);
  revised.add(id);
  current[series][book - 1][item - 1] = entry;
}
assert.equal(revised.size, 31);
for (const [series, groups] of Object.entries(v2)) {
  for (const [index, rows] of groups.entries()) {
    const n = index + 1;
    if (series === "practice")
      assert.deepEqual(
        priorSkills(n),
        rows.map((row) => row.name),
      );
    const old = series === "practice" ? undefined : getPriorBook(series, n);
    const next = old ? currentBook(series, n) : undefined;
    for (const [j] of rows.entries()) {
      const i = old ? j : 0;
      const a = old ?? getPriorBook(series, n, j + 1);
      const b = next ?? currentBook(series, n, j + 1);
      const key = [series, n, j + 1].join("/");
      if (revised.has(key)) {
        assert.notEqual(a.questions[i].stem, b.questions[i].stem, key);
        assert.equal(a.questions[i].stem, rows[j].stem, key);
      } else {
        assert.deepEqual(a.questions[i], b.questions[i], key);
        assert.deepEqual(a.keys[i], b.keys[i], key);
      }
    }
  }
}
const unique = new Set(),
  topics = new Set(),
  files = new Set();
let illustrations = 0,
  plots = 0,
  multiple = 0;
for (const [series, groups] of Object.entries(current)) {
  const practice = series === "practice";
  assert.equal(groups.length, practice ? 7 : 20);
  for (const [index, rows] of groups.entries()) {
    const n = index + 1;
    const size = practice ? 100 : 50;
    assert.equal(rows.length, size);
    const paper = practice ? undefined : currentBook(series, n);
    if (practice)
      assert.deepEqual(
        skills(n),
        rows.map((row) => row.name),
      );
    const submitted = {};
    const counts = { O: 0, A: 0, N: 0 };
    const sources = new Set(),
      subjects = new Set();
    for (const [i, row] of rows.entries()) {
      const book = paper ?? currentBook(series, n, i + 1);
      const item = practice ? 0 : i;
      const q = book.questions[item],
        key = book.keys[item];
      const where = [series, n, i + 1, row.name].join(" ");
      counts[row.type]++;
      topics.add(row.name);
      subjects.add(row.t);
      if (row.type === "N") {
        assert.equal(row.src, undefined, where);
        if (row.recipe) {
          const [j] = row.recipe;
          const recipe = recipes[row.t][j];
          assert.doesNotMatch(recipe.mode, /^X/, where);
          assert.equal(row.name, recipe.name, where);
          assert.ok(!seen.has(q.stem + "|" + (q.figure ?? "")), where);
        }
      } else {
        assert.match(row.src, /\.(?:docx?|pdf)#[1-9]\d*$/, where);
        files.add(row.src.split("#")[0]);
        if (!practice) assert.ok(!sources.has(row.src), where);
        sources.add(row.src);
      }
      const id = q.stem + "|" + (q.figure ?? "");
      assert.ok(!unique.has(id), where);
      unique.add(id);
      if (q.grid) {
        plots++;
        assert.ok(key.figure, where);
      }
      if (q.figure) {
        illustrations++;
        assert.match(q.figure, /^<svg .*<\/svg>$/s, where);
        assert.doesNotMatch(
          q.figure,
          /\bon\w+\s*=|href=|<foreignObject/i,
          where,
        );
      }
      assert.doesNotMatch(
        JSON.stringify([q, key]),
        /undefined|Infinity|NaN|<script|反比例|[.]\d{8}|null\]/,
        where,
      );
      assert.ok(key.explanation.length >= 32, where);
      if (practice) assert.equal(row.t, index, where);
      else {
        assert.equal(i < 12, !!q.fields[0].options, where);
        if (i === 38) assert.ok(q.grid, where);
        if (i >= 38 && i < 43) assert.ok(q.figure, where);
      }
      assert.equal(q.fields.length, key.values.length, where);
      if (q.fields.length > 1) multiple++;
      const answers = {};
      for (const [j, f] of q.fields.entries()) {
        const value = key.values[j];
        assert.ok(value, where);
        if (f.options) {
          assert.ok(f.options.length >= 3 && f.options.length <= 4, where);
          assert.equal(
            f.options.length,
            new Set(f.options.map((o) => o.html)).size,
            where,
          );
          assert.ok(
            f.options.some((o) => o.value === value),
            where,
          );
        }
        assert.ok(!(f.id in submitted), where);
        answers[f.id] = value;
      }
      if (practice)
        assert.equal(
          gradeExam(book, cleanExamValues(book.questions, answers, true)).score,
          2,
          where,
        );
      else Object.assign(submitted, answers);
    }
    assert.deepEqual(counts, { O: size * 0.4, A: size * 0.3, N: size * 0.3 });
    if (paper) {
      const expected = series === "final" ? 7 : n <= 6 ? 2 : n <= 12 ? 3 : 4;
      assert.deepEqual(
        [...subjects].sort(),
        Array.from({ length: expected }, (_, i) => i),
      );
      const result = gradeExam(
        paper,
        cleanExamValues(paper.questions, submitted, true),
      );
      assert.equal(
        result.score,
        100,
        [series, n, result.correct.findIndex((c) => !c) + 1].join(" "),
      );
      assert.throws(() => cleanExamValues(paper.questions, {}, true));
    }
  }
}
assert.equal(unique.size, 2700);
assert.ok(illustrations >= 1400 && plots >= 40 && multiple > 200);
console.log({
  edition: 3,
  items: unique.size,
  topics: topics.size,
  files: files.size,
  illustrations,
  plots,
  multiple,
});

const {halfChoicePaper}=await load("src/server/math-final-choices.ts");
const {verifyChoicePaper}=await import("./verify-math-choice-paper.mjs");
for(let n=7;n<=20;n++){
  const source=currentBook("final",n);
  verifyChoicePaper(source,halfChoicePaper(source,n),n);
}
console.log("Verified all 14 new final papers and their original grading inputs.");

// A selection-only investigation and a mixed written/selection investigation
// both contain option lists, but only the former belongs to the choice section.
const mixedPaper=structuredClone(currentBook("final",7));
for (const index of [28,29]) {
  const q=mixedPaper.questions[index], key=mixedPaper.keys[index];
  const original=mixedPaper.questions[0].fields[0];
  if (index===28) { q.fields=[{...original,id:"existing-choice"}]; key.values=[mixedPaper.keys[0].values[0]]; }
  else { q.fields=[{...original,id:"mixed-choice"},{id:"mixed-number",label:"数量",kind:"number"}]; key.values=[mixedPaper.keys[0].values[0],"7"]; }
}
const grouped=halfChoicePaper(mixedPaper,7);
verifyChoicePaper(mixedPaper,grouped,7);
assert.ok(grouped.questions[0].section===0 && grouped.questions.find(q=>q.sourceNumber===29).section===0);
assert.notEqual(grouped.questions.find(q=>q.sourceNumber===30).section,0);
