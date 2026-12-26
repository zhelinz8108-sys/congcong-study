import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { checkEnglishTerm } from "./check-english-term.mjs";
import { appRoot, loadHolidayTestModule as load } from "./holiday-math-test-utils.mjs";

const { default: manifest } = await load("content/english-six-knowledge/manifest.public.json");
const { firstHalf } = await load("src/lib/english-term/units-1-4.ts");
const { secondHalf } = await load("src/lib/english-term/units-5-8.ts");
const { exam } = await load("src/lib/english-term/exam.ts");
const units = [...firstHalf, ...secondHalf];
const { catalogue, attachPractice } = await load("src/lib/english-term/detail/catalogue.ts");
const { extensionCollection } = await load("src/server/extension-practice/bank.ts");

function checkText(values, label) {
  assert.ok(Array.isArray(values) && values.length, label);
  for (const value of values) assert.match(value, /\S/u, label);
}

function checkQuestions(questions, count, label) {
  assert.equal(questions.length, count, label);
  for (const [index, q] of questions.entries()) {
    const item = `${label} #${index + 1}`;
    checkText([q.prompt, q.why], item);
    checkText(q.options, item);
    assert.equal(q.options.length, 3, item);
    assert.equal(new Set(q.options.map(option => option.trim())).size, 3, item);
    assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length, item);
  }
  assert.equal(new Set(questions.map(q => q.prompt.trim())).size, count, `${label} duplicate prompt`);
}

assert.equal(units.length, 8);
assert.deepEqual(units.map(u => [u.id, u.title]), manifest.units.map(u => [u.number, u.title]));
for (const unit of units) {
  const label = `Unit ${unit.id}`;
  checkText([unit.theme, unit.goal], label);
  for (const key of ["words", "chunks"]) {
    assert.ok(unit[key].length, `${label} ${key}`);
    for (const pair of unit[key]) {
      assert.equal(pair.length, 2, label);
      assert.match(pair[0], /[a-z]/i, label);
      assert.match(pair[1], /\p{Script=Han}/u, label);
    }
  }
  assert.equal(unit.steps.length, 7, label);
  for (const step of unit.steps) {
    checkText([step.cue, step.rule, step.example, step.tip, step.meaning, step.another, step.note], label);
    assert.notEqual(step.example, step.another);
    for (const line of [step.example, step.another]) assert.doesNotMatch(line, /\p{Script=Han}/u);
    for (const explanation of [step.meaning, step.tip, step.note]) assert.match(explanation, /\p{Script=Han}/u);
  }
  checkText([unit.sound.label, unit.sound.hint], `${label} sound`);
  checkText(unit.sound.examples, `${label} pronunciation examples`);
  checkText([unit.mistake.wrong, unit.mistake.right, unit.mistake.why], `${label} mistake`);
  assert.notEqual(unit.mistake.wrong, unit.mistake.right, label);
  assert.equal(unit.dialogue.length, 2, label);
  assert.equal(unit.dialogueMeaning.length, 2);
  checkText([...unit.dialogue, ...unit.dialogueMeaning, unit.dialogueNote], label);
  checkText([unit.writing.meaning, unit.writing.coaching], label);
  assert.equal(unit.writing.plan.length, 3, label);
  checkText([unit.writing.task, ...unit.writing.plan], `${label} writing plan`);
  checkText(unit.writing.model, `${label} writing model`);
  checkQuestions(unit.quiz, 3, `${label} quiz`);
  assert.equal(exam.filter(q => q.unit === unit.id).length, 3, `${label} exam coverage`);
}

checkQuestions(exam, 24, "Exam");
const skills = { 听力: 4, 语音: 3, 词句: 4, 语法: 5, 情景交际: 3, 阅读: 5 };
for (const [skill, count] of Object.entries(skills)) {
  assert.equal(exam.filter(q => q.skill === skill).length, count, skill);
}
for (const q of exam) {
  if (q.skill === "听力") {
    assert.match(q.audio, /[a-z]/i, q.prompt);
    assert.doesNotMatch(q.audio, /\p{Script=Han}/u, q.prompt);
  }
  if (q.skill === "阅读") assert.match(q.passage, /[a-z]/i, q.prompt);
}
assert.equal(new Set(exam.filter(q => q.skill === "阅读").map(q => q.passage)).size, 2);
console.log("English term review passed for eight units, their quizzes and the 24-question exam.");

// Render the same tree as the server. Only the private textbook headings are fixtures.
const require = createRequire(import.meta.url);
const cache = new Map();
function component(file) {
  if (cache.has(file)) return cache.get(file);
  const output = ts.transpileModule(readFileSync(file, "utf8"), {
    fileName: file, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  const exports = {};
  new Function("exports", "require", output)(exports, name => {
    if (name.endsWith(".css")) return {};
    if (!name.startsWith("@/") && !name.startsWith(".")) return require(name);
    const path = name.startsWith("@/") ? resolve(appRoot, "src", name.slice(2)) : resolve(dirname(file), name);
    return component(path + (existsSync(path + ".tsx") ? ".tsx" : ".ts"));
  });
  cache.set(file, exports);
  return exports;
}
const { TermReview } = component(resolve(appRoot, "src/app/subjects/[id]/english/term-review/term-review.tsx"));
const chapters = units.map(unit => ({ ...unit, index: catalogue[unit.id - 1].index, sections: Array.from({ length: 8 }, (_, i) =>
  ({ id: "unit-" + unit.id + "-section-" + i, title: "教材章节 " + i })) }));
const html = renderToStaticMarkup(createElement(TermReview, { subject: "english", profile: "fixture", units: chapters, exam }));
checkEnglishTerm(html, units);
console.log("Continuous English review verified in initial HTML across all 8 units and 56 explanations.");

const { PointReader } = component(resolve(appRoot, "src/app/subjects/[id]/english/term-review/[unit]/point-reader.tsx"));
const range = count => Array.from({ length: count }, (_, i) => i + 1);
let total = 0, terms = 0, linked = 0;
const prompts = new Set();
for (const unit of units) {
  const label = "Unit " + unit.id;
  const detail = catalogue[unit.id - 1];
  const bank = await extensionCollection("english", "unit-" + unit.id);
  const points = attachPractice(detail, bank.questions);
  const { index } = detail;
  assert.equal(detail.title, unit.title);
  assert.deepEqual(new Set(points.map(p => p.category)), new Set(["词汇", "语法", "交际", "搭配", "语音", "读写"]));
  assert.deepEqual(detail.points.flatMap(p => p.steps).sort((a, b) => a - b), range(unit.steps.length), label);
  assert.deepEqual(points.flatMap(p => p.practice.map(q => q.id)).sort(), bank.questions.map(q => q.id).sort());
  assert.equal(bank.questions.length, 150);
  const words = [...unit.words, ...unit.chunks];
  assert.equal(index.vocabulary.length, words.length);
  for (const [i, [word]] of words.entries()) {
    const point = points[index.vocabulary[i] - 1];
    assert.ok(point.terms.some(pair => pair[0] === word), label + " " + word);
    assert.ok([point.title, point.rule, point.example, point.prompt, ...point.options, point.why].join(" ")
      .toLowerCase().includes(word.toLowerCase()), label + " missing " + word);
  }
  for (const [key, category] of [["dialogue", "交际"], ["sound", "语音"], ["writing", "读写"]]) {
    assert.equal(points[index[key] - 1].category, category, label + key);
  }
  for (const n of [...index.steps, ...index.vocabulary, index.sound, index.writing, index.dialogue]) {
    assert.ok(html.includes('href="/subjects/english/english/term-review/' + unit.id + '?point=' + n + '"'));
  }
  checkQuestions(points, detail.points.length, label);
  for (const p of points) {
    const item = label + " " + p.title;
    assert.ok(p.rule.length >= 50 && p.why.length >= 12, item);
    assert.match(p.example, /[A-Za-z]+ [A-Za-z]/, item);
    assert.doesNotMatch(p.example, /\p{Script=Han}/u);
    for (const value of [p.meaning, p.rule, p.why]) assert.match(value, /\p{Script=Han}/u, item);
    assert.ok(p.practice.length, item);
    assert.ok(!prompts.has(p.prompt), item);
    prompts.add(p.prompt);
    const content = renderToStaticMarkup(createElement(PointReader, {
      profile: "fixture", subject: "english", unit: unit.id, title: unit.title,
      theme: unit.theme, points, initial: p.number,
    })).replaceAll("&#x27;", "'").replaceAll("&amp;", "&").replaceAll("&quot;", '"');
    for (const text of [p.rule, p.example, p.meaning, p.prompt, ...p.options]) assert.ok(content.includes(text), item);
    assert.ok(!content.includes(p.why), item + " revealed explanation too early");
    for (const q of p.practice) {
      const ref = bank.questions.find(row => row.number === q.number);
      assert.equal(q.id, ref.id, item);
      assert.ok(content.includes("/extension-practice/unit-" + unit.id + "?q=" + q.id), item);
    }
  }
  total += points.length;
  linked += bank.questions.length;
  terms += words.length;
}
assert.ok(total >= 388);
assert.equal(terms, 206);
assert.equal(linked, 1200);
console.log("Verified " + total + " detailed lessons with examples and exercises, " + terms + " vocabulary entries and " + linked + " live question links.");
