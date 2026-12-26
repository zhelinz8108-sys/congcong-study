import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import { loadHolidayTestModule as load } from "./holiday-math-test-utils.mjs";

const { assess, getPaper, summaries } = await load("src/server/english-finals/papers.ts");
const { skillFor, bands, criteria } = await load("src/lib/english-finals.ts");
assert.equal(summaries.length, 10);
const student = await PDFDocument.load(readFileSync("content/english-finals/student.pdf"));
assert.equal(student.getPageCount(), 60);
assert.equal(criteria.reduce((n, [, max]) => n + max, 0), 10);
const sources = new Set();
const readings = new Set();
const targets = new Set();
for (const { number } of summaries) {
  const paper = getPaper(number);
  const audio = statSync("content/english-finals/audio/" + number + ".mp3");
  assert.ok(audio.isFile() && audio.size > 1800000);
  assert.equal(paper.times.length, 4);
  assert.ok(paper.times.every((t, i) => t > (paper.times[i - 1] ?? -1) && t < audio.size / 6000));
  assert.equal(paper.sections.length, 14);
  const questions = paper.sections.flatMap(s => s.questions);
  assert.equal(questions.length, 70);
  const empty = Array(70).fill("");
  const { score, marks, scripts, model, tip } = assess(number, empty);
  assert.equal(score, 0);
  assert.ok(tip && model.split(/\s+/).length >= 50);
  assert.doesNotMatch(JSON.stringify(paper), /"(?:why|answers|correct|model|script|marks)"\s*:/);
  const keys = marks.map(mark => mark.answers[0]);
  const result = assess(number, keys);
  assert.equal(result.score, 90);
  assert.ok(result.marks.every(mark => mark.correct));
  assert.equal(new Set(marks.map(m => m.point.split(".")[0])).size, 8);
  const figures = questions.filter(q => q.pictures);
  assert.equal(figures.length, 2);
  for (const q of figures) {
    assert.ok(q.id >= 6 && q.id <= 10);
    assert.equal(q.pictures.length, q.options.length);
    assert.equal(new Set(q.pictures).size, 3);
    for (const svg of q.pictures) {
      assert.match(svg, /^<svg [^>]+viewBox="0 0 100 60"/);
      assert.doesNotMatch(svg, /(?:href|script|NaN|undefined|foreignObject)/i);
    }
  }
  const passage = paper.sections[8].passage;
  const gaps = [...passage.matchAll(/\(([1-5])\)\s*([a-z])___/gi)];
  assert.equal(gaps.length, 5);
  for (const [j, [, n, initial]] of gaps.entries()) {
    assert.equal(Number(n), j + 1);
    assert.ok(marks[40 + j].answers.every(a => a[0].toLowerCase() === initial.toLowerCase() && !a.includes(" ")));
  }
  const positions = [0, 0, 0];
  const totals = [0, 0, 0];
  paper.sections.forEach((section, i) => {
    if (scripts[i]) sources.add(scripts[i]);
    assert.equal(!!scripts[i], i === 2 || i === 3);
    if (i >= 10) readings.add(section.passage);
    if (i === 9) assert.equal(new Set(section.bank).size, 6);
    for (const q of section.questions) {
      const index = q.id - 1;
      const mark = marks[index];
      targets.add(mark.point);
      assert.ok(q.stem && mark.why && mark.lesson && mark.answers.every(Boolean));
      assert.equal(!!mark.script, i < 2);
      if (mark.script) sources.add(mark.script);
      totals[skillFor(i)] += q.points;
      const count = [3, 3, 2, 0, 3, 3, 0, 0, 0, 6, 3, 2, 3, 0][i];
      assert.equal(q.options.length, count);
      assert.equal(new Set(q.options).size, count);
      if (count) {
        assert.ok(q.options.includes(keys[index]));
        if (count === 3) positions[q.options.indexOf(keys[index])]++;
      } else {
        assert.ok(q.stem.includes("___"));
        for (const answer of mark.answers) {
          const variant = [...keys];
          variant[index] = " " + answer.toUpperCase().replaceAll("'", "’") + "  ";
          assert.equal(assess(number, variant).score, 90);
        }
      }
      const wrong = [...keys];
      wrong[index] = q.options.find(opt => opt !== keys[index]) ?? "not my answer";
      assert.equal(assess(number, wrong).score, 90 - q.points);
    }
  });
  assert.deepEqual(totals, bands.slice(0, 3));
  assert.deepEqual(positions, [10, 10, 10]);
  assert.equal(new Set(keys.slice(45, 50)).size, 5);
}
assert.equal(sources.size, 120);
assert.equal(readings.size, 40);
console.log(`English finals passed: 10 papers, 700 marked items, 10 writing prompts, 120 scripts, 40 texts, ${targets.size} referenced lesson points.`);
