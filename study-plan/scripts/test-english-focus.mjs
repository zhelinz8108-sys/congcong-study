import assert from "node:assert/strict";
import ts from "typescript";
import { statSync, readFileSync } from "node:fs";
import { loadHolidayTestModule as load } from "./holiday-math-test-utils.mjs";

const { focusList, focusTypes, focusTopics, examTargets, dayOf, sequence, stats } =
  await load("src/lib/english-focus.ts");
const { moduleFor, forStudent, feedback } = await load("src/server/english-focus/bank.ts");
const { applyEntries, mark, InvalidAttempt, StaleAttempt } = await load("src/server/english-focus/grade.ts");
const { catalogue } = await load("src/lib/english-term/detail/catalogue.ts");
assert.equal(focusTypes.length, 16);
assert.equal(focusTopics.length, 32);
assert.throws(() => moduleFor("../other"));
const seen = new Set(),
  refs = new Set();
let pictorialChoices = 0,
  pictures = 0,
  tracks = 0,
  written = 0,
  choices = 0;
for (const { id, title } of focusList) {
  const source = moduleFor(id);
  assert.equal(source.title, title, id);
  assert.ok(source.example?.length > 20 && source.guide.length >= 3, id);
  assert.equal(source.items.length, 30);
  const lesson = forStudent(id, source);
  assert.equal(lesson.items.length, 30);
  assert.deepEqual(feedback(source, {}), {});
  for (const [i, q] of source.items.entries()) {
    const tag = id + "-" + (i + 1),
      student = lesson.items[i];
    assert.ok(q.stem.trim() && q.why.trim().length >= 40, tag);
    assert.match(q.ref, /^[1-8]\.\d\d$/, tag);
    assert.ok(catalogue[Number(q.ref[0]) - 1].points[Number(q.ref.slice(2)) - 1], tag);
    refs.add(q.ref);
    const sig = JSON.stringify([q.passage, q.audio, q.images, q.stem, q.options]);
    assert.ok(!seen.has(sig), tag);
    seen.add(sig);
    assert.ok(q.answers.length && q.answers.every((a) => a.trim()), tag);
    for (const a of q.answers) assert.equal(mark(q, a), q.rubric ? null : true, tag);
    assert.equal(mark(q, " "), false);
    for (const field of ["answers", "why", "audio", "rubric", "ref"]) assert.ok(!(field in student), tag);
    if (q.options) {
      choices++;
      assert.equal(q.answers.length, 1, tag);
      assert.ok(q.options.includes(q.answers[0]) && new Set(q.options).size === q.options.length, tag);
      for (const opt of q.options) assert.equal(mark(q, opt), q.answers[0] === opt, tag);
    }
    assert.equal(!!q.images, id === "t14");
    if (q.images) {
      pictures++;
      assert.ok(q.images.length);
      for (const path of q.images) {
        assert.match(path, /^\/[\w/-]+\.webp$/);
        assert.ok(statSync("public" + path).size > 1000, tag);
      }
    }
    assert.equal(!!q.audio, id === "t01" || id === "t16");
    if (student.pictures) {
      assert.equal(id, "t16");
      assert.equal(student.pictures.length, q.options.length);
      for (const svg of student.pictures) assert.match(svg, /^<svg /);
      pictorialChoices += student.pictures.length;
    }
    if (q.audio) {
      tracks++;
      assert.equal(student.media, "/api/english/focus/audio/" + tag + ".mp3");
      assert.ok(statSync("content/english-focus/audio/" + tag + ".mp3").size > 4000, tag);
    }
    assert.equal(!!q.rubric, id === "t14" || id === "t15");
    if (q.rubric) {
      written++;
      assert.equal(q.rubric.length, 3);
      assert.ok(student.writing);
    }
  }
}
assert.equal(pictorialChoices, 12);
assert.deepEqual([seen.size, pictures, tracks, written], [1440, 30, 60, 60]);
assert.deepEqual(examTargets(1, 2, "1.32", "语法", ""), ["t16", "k07"]);
assert.deepEqual(examTargets(35, 6, "1.28", "语法", "改成否定句"), ["t06", "k21"]);
const now = Date.UTC(2026, 9, 10, 15, 59),
  day = dayOf(now),
  ms = 86400000;
assert.equal(dayOf(now + 60000), day + 1);
const lesson = moduleFor("t02");
const a = lesson.items[0].answers[0],
  b = lesson.items[0].options.find((x) => x !== a);
const send = (book, input, version, at = now) =>
  applyEntries(lesson, book, [{ id: 1, input, version }], at, false);
let book = send({}, b, 0);
assert.equal(stats(book, day).mistakes.length, 1);
assert.deepEqual(Object.keys(feedback(lesson, book)), ["1"]);
assert.throws(() => send(book, a, 0), StaleAttempt);
assert.throws(() => send(book, "", 1), InvalidAttempt);
assert.throws(() => send(book, "missing", 1), InvalidAttempt);
book = send(book, a, 1);
assert.equal(book[1].first.input, b);
assert.equal(book[1].last.right, true);
assert.deepEqual(stats(book, day).due, []);
assert.deepEqual(stats(book, day + 1).due, [1]);
book = send(book, a, 2, now + ms);
assert.deepEqual(stats(book, day + 2).due, []);
assert.deepEqual(stats(book, day + 3).due, [1]);
book = send(book, a, 3, now + ms * 3);
assert.equal(stats(book, day + 4).scheduled, 0);
assert.deepEqual(stats(book, day + 4).missed, [1]);
const writing = moduleFor("t15");
const text = { id: 1, version: 0, input: "My friend." };
const essay = applyEntries(writing, {}, [text], now, false);
assert.equal(stats(essay, day).done, 0);
assert.deepEqual(stats(essay, day).pending, [1]);
const self = (checks) => applyEntries(writing, essay, [{ ...text, version: 1, checks }], now, false);
assert.throws(() => self([true]), InvalidAttempt);
assert.equal(self([true, true, true])[1].first.right, true);
assert.equal(self([true, false, true])[1].last.right, false);
const batch = (i) => sequence(i).map((id) => ({ id, input: lesson.items[id - 1].answers[0], version: 0 }));
const first = applyEntries(lesson, {}, batch(0), now, true);
assert.equal(stats(first, day).mastered, false);
assert.equal(stats(applyEntries(lesson, first, batch(1), now, true), day).mastered, true);
assert.throws(() => applyEntries(lesson, {}, batch(0), now, false), InvalidAttempt);
assert.throws(() => applyEntries(lesson, {}, [text, text], now, true), InvalidAttempt);
assert.equal(mark({ stem: "改为否定句", answers: ["He did not go."] }, "He didn’t go！"), true);
assert.equal(mark({ stem: "用缩写形式", answers: ["He didn't go."] }, "He did not go."), false);

// Run the actual page storage code with a SELECT-only adapter. Both a fresh
// database and a populated family database must work without any DDL.
const compiled = ts.transpileModule(readFileSync("src/server/english-focus/storage.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const storage = {};
let present = false;
const pool = {
  async query(sql, params) {
    assert.match(sql, /^SELECT /);
    if (sql.includes("to_regclass")) return { rows: [{ present }] };
    assert.ok(present);
    assert.deepEqual(params, ["local-student", "english:focus:v1:t02"]);
    return { rows: [{ scope: params[1], payload: book }] };
  },
};
const dependencies = {
  "server-only": {},
  "@/lib/db": { pool },
  "@/lib/cloud-progress-schema": {
    ensureCloudProgressSchema() {
      assert.fail("Page reads must never initialise the schema");
    },
  },
  "@/lib/english-focus": await load("src/lib/english-focus.ts"),
  "./grade": await load("src/server/english-focus/grade.ts"),
};
new Function("require", "exports", compiled)((name) => dependencies[name], storage);
assert.deepEqual(await storage.loadBooks("local-student"), {});
present = true;
assert.deepEqual(await storage.loadBooks("local-student", "t02"), { t02: book });
console.log("English focus tests passed", {
  modules: focusList.length,
  items: seen.size,
  choices,
  written,
  pictures,
  pictorialChoices,
  tracks,
  refs: refs.size,
});
