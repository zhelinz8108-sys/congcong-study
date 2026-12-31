// The isolated release worker supplies the same private content key as the app.
// Never log prompt, answer or source text from the decrypted edition.
import assert from "node:assert/strict";
import { loadHolidayTestModule as load } from "./holiday-math-test-utils.mjs";

const { getPaper, assess } = await load("src/server/english-finals/papers.ts");
const { displayNumber, orderedPaperNumbers } = await load("src/lib/english-finals.ts");
assert.equal(orderedPaperNumbers.length, 55);
const passages = new Set();
let variants = 0;
for (const [position, number] of orderedPaperNumbers.entries()) {
  assert.equal(displayNumber(number), position + 1);
  if (number <= 40) continue;
  const paper = getPaper(number);
  assert.equal(paper.number, number);
  assert.ok(!/"(?:answers|answer|why|correct|sourceId|qid|marks|variants)"\s*:/.test(JSON.stringify(paper)));
  assert.deepEqual(paper.sections.map(s => s.questions.length), [10,5,5,5,5,5,5]);
  for (const section of paper.sections) if (section.passage) passages.add(section.passage);
  const items = paper.sections.flatMap(s => s.questions);
  const empty = assess(number, Array(40).fill(""));
  assert.equal(empty.score, 0);
  const { marks } = empty;
  assert.equal(marks.length, 40);
  for (let u = 1; u <= 8; u++) assert.equal(marks.filter(m => m.source.unit === u).length, 5);
  const filled = marks.map(m => m.answers[0]);
  assert.equal(assess(number, filled).score, 100);
  for (const [i, item] of items.entries()) {
    const m = marks[i];
    assert.equal(item.id, i + 1);
    assert.ok(m.source.href.startsWith("/six/resource/") && m.why && !m.correct);
    assert.ok(!item.options.length || item.options.includes(filled[i]));
    const changed = [...filled];
    changed[i] = item.options.find(o => o !== filled[i]) ?? "wrong answer";
    const wrong = assess(number, changed);
    assert.equal(wrong.score, 100 - item.points);
    assert.equal(wrong.marks[i].correct, false);
    if (item.options.length) continue;
    for (const answer of m.answers) {
      changed[i] = answer.toUpperCase().replaceAll(" | ", "|").replaceAll("'", "’") + "  ";
      assert.equal(assess(number, changed).score, 100);
      variants++;
    }
  }
}
assert.equal(passages.size, 60);
console.log("Checked 15 English source exams, 600 individual score changes and", variants, "accepted fill responses.");
