import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { loadHolidayTestModule } from "./holiday-math-test-utils.mjs";

const { extensionManifest } = await loadHolidayTestModule("src/server/extension-practice/bank.ts");
const { answered, practiceGroup, resumeQuestion, roundSize } = await loadHolidayTestModule("src/lib/english-extension-round.ts");
const { collections } = await extensionManifest("english");
const { units } = JSON.parse(await readFile("content/english-six-knowledge/manifest.public.json", "utf8"));

assert.equal(roundSize, 5);
assert.equal(collections.length, units.length);
for (const collection of collections) {
  const unit = units[collection.chapter];
  assert.equal(collection.id, `unit-${unit.number}`);
  assert.equal(collection.title, `Unit ${unit.number} · ${unit.title}`);

  // Resuming from a completed question must traverse every bank ID once.
  for (const kind of ["all", "选择题", "填空题"]) {
    const questions = collection.questions.filter(q => kind === "all" || q.kind === kind);
    const progress = { lastQuestionId: "", responses: {} };
    for (const [index, q] of questions.entries()) {
      const current = resumeQuestion(questions, progress);
      assert.equal(current, q.id);
      const { group } = practiceGroup(questions, current, progress.responses);
      assert.equal(group.length, roundSize);
      assert.equal(group[index % roundSize], q);
      progress.responses[current] = { submitted: true, submissions: 1 };
      progress.lastQuestionId = current;
    }
    assert.equal(practiceGroup(questions, progress.lastQuestionId, progress.responses).another, undefined);
  }
}

const questions = collections[0].questions;
const [first, second, third, fourth, fifth, sixth] = questions;
const submitted = { submitted: true, submissions: 1 };
const draft = { submitted: false, submissions: 0 };
const responses = { [second.id]: submitted, [third.id]: draft, [fourth.id]: submitted, [fifth.id]: submitted };
assert.equal(resumeQuestion(questions, { lastQuestionId: third.id, responses }), third.id);
assert.equal(practiceGroup(questions, fifth.id, responses).next, first);
assert.equal(practiceGroup(questions, third.id, responses).another, sixth);
assert.equal(answered({ submitted: false, submissions: 1 }), true);
assert.equal(answered(draft), false);
assert.equal(answered(), false);
console.log("English extension practice passed for eight units, both question types, drafts and skipped questions.");
