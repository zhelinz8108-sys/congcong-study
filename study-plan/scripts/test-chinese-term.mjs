import assert from "node:assert/strict";
import { loadHolidayTestModule as load } from "./holiday-math-test-utils.mjs";

const { default: index } = await load("src/data/chinese-six-index.json");
const { units, sections } = await load("src/lib/chinese-term/course.ts");
const { exam } = await load("src/lib/chinese-term/exam.ts");
const { methods, sentenceTips } = await load("src/lib/chinese-term/methods.ts");
const ids = sections.flatMap(s => s.groups.flatMap(g => g.items.map(i => i.id)));
const expected = index.items.map(i => i.id).concat(index.skills.map(s => "skill-" + String(s.number).padStart(2, "0")));
assert.equal(ids.length, 191);
assert.deepEqual(ids.sort(), expected.sort(), "every existing resource must be listed once");
assert.deepEqual(units.map(u => u.id), [1, 2, 3, 4, 5, 6, 7, 8]);
assert.deepEqual(units.flatMap(u => u.passages.map(p => p.id)), index.items.filter(i => i.module === "lessons").map(i => i.id));
assert.deepEqual(sentenceTips.map(t => t.id), index.items.filter(i => i.module === "sentences").map(i => i.id));
assert.ok(sentenceTips.every(t => t.example && t.tip));
assert.ok(methods.every(m => m.prompt && m.example && units.some(u => u.id === m.unit)));
for (const u of units) {
  assert.equal(u.passages.at(-1).id, "garden-" + u.id);
  assert.ok(u.skill.title && u.method && u.look && u.hint && u.alt);
  assert.equal(u.words.length, 4);
  assert.equal(u.reading.length, 5);
  assert.equal(u.models.length, 10);
  assert.ok(u.reading.every(r => r.id.startsWith("reading-")));
  assert.ok(u.models.every(r => index.items.find(i => i.id === r.id)?.unit === u.id));
  assert.ok(u.words.every(w => w.length === 3 && w.every(Boolean)));
  assert.ok(u.passages.every(p => p.question && p.answer && p.title));
  assert.equal(exam.filter(q => q.unit === u.id).length, 3);
}
assert.equal(exam.length, 24);
assert.equal(new Set(exam.map(q => q.prompt)).size, 24);
assert.deepEqual(new Set(exam.map(q => q.skill)), new Set(["字词", "句子", "阅读", "表达"]));
for (const q of exam) {
  assert.equal(q.options.length, 3);
  assert.equal(new Set(q.options).size, q.options.length);
  assert.ok(q.why && q.options[q.answer] && q.prompt);
}
console.log("Chinese review verified across 26 lessons, 8 gardens, 191 resources and 24 original questions.");
