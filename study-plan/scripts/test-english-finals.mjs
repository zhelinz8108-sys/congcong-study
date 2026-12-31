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

const written = JSON.parse(readFileSync("src/server/english-finals/written.json", "utf8"));
const sprint = JSON.parse(readFileSync("src/server/english-finals/sprint.json", "utf8"));
const sprintPoints = new Set();
const { catalogue } = await load("src/lib/english-term/detail/catalogue.ts");
const { validPaper, writtenCount, writtenBands, sprintBands, writtenSkillFor, displayNumber, orderedPaperNumbers, finalSet, examRevision } = await load("src/lib/english-finals.ts");
const unique = new Set();
async function booklet(name, pages) {
  const doc = await PDFDocument.load(readFileSync("content/english-finals/written-" + name + ".pdf"));
  assert.equal(doc.getPageCount(), pages);
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    assert.ok(Math.abs(width - 595.28) < 1 && Math.abs(height - 841.89) < 1);
  }
}
await booklet("student", 40);
await booklet("answers", 40);
await booklet("advanced-student", 40);
await booklet("advanced-answers", 40);
await booklet("sprint-student", 40);
await booklet("sprint-answers", 40);
for (const group of [sprint.names, sprint.points, sprint.instructions]) assert.equal(group.length, 8);
assert.equal(sprint.papers.length, 10);
for (const group of [written.names, written.points, written.instructions]) assert.equal(group.length, 7);
assert.equal(written.papers.length, 20);
// The existing 40 links, local records, uploads and grade IDs belong to revision 3.
assert.equal(examRevision, 3);
const ordered = Array.from({ length: 55 }, (_, i) => i < 15 ? i + 41 : i - 14);
assert.deepEqual(orderedPaperNumbers, ordered);
for (const [i, id] of ordered.entries()) {
  assert.equal(validPaper(String(id)), true);
  assert.equal(displayNumber(id), i + 1);
  assert.equal(finalSet(id), i < 15 ? "source" : ["listening", "written", "advanced", "sprint"][Math.floor((i - 15) / 10)]);
}
for (const invalid of ["0", "01", "011", "20a", "56", "60", "031", "021", "041", "055", "11.0"]) assert.equal(validPaper(invalid), false);
for (const [i, paper] of [...written.papers, ...sprint.papers].entries()) {
  const { number, sections } = paper;
  assert.equal(number, 11 + i);
  assert.equal(validPaper(String(number)), true);
  await booklet(number, 4);
  const prompts = getPaper(number);
  assert.doesNotMatch(JSON.stringify(prompts), /"(?:answer|why|lesson|audio|times|scripts|task|targets)"\s*:/);
  const isSprint = number > 30;
  assert.deepEqual(sections.map(s => s.items.length), isSprint ? Array(8).fill(5) : [5,5,10,5,5,5,5]);
  assert.deepEqual(prompts.sections.map(s => s.title), isSprint ? sprint.names : written.names);
  if (isSprint) {
    assert.equal(new Set(sections.flatMap(s => s.items.map(q => q.ref[0]))).size, 8);
    assert.ok(sections[3].items.every(q => /\[[^\]]+\].*___/.test(q.stem)));
    const source = sections[4].passage.split("(21)")[0].toLowerCase();
    for (const q of sections[4].items) assert.ok(source.includes(q.answer.toLowerCase()));
  } else {
    assert.equal(new Set(sections[2].items.map(q => q.ref[0])).size, 8);
  }
  for (const j of isSprint ? [4,6] : [3,5]) {
    const gaps = [...sections[j].passage.matchAll(/\((\d+)\) ___/g)];
    assert.deepEqual(gaps.map(m => Number(m[1])), sections[j].items.map(q => q.id));
    assert.ok(sections[j].passage.split(/\s+/).length > 60);
  }
  assert.ok(sections.at(-1).passage.split(/\s+/).length > 100);
  const items = sections.flatMap(s => s.items);
  if (number > 20) {
    assert.ok(new Set(items.map(q => q.ref)).size >= 30);
    assert.ok(items.every(q => q.why.length > 15));
    for (const q of sections[2].items) assert.equal(q.stem.split("___").length, 2);
  }
  const keys = items.map(q => q.answer);
  const questions = prompts.sections.flatMap(s => s.questions);
  assert.equal(questions.length, writtenCount);
  assert.equal(assess(number, keys).score, 100);
  const { marks, score } = assess(number, Array(writtenCount).fill(""));
  assert.equal(score, 0);
  const counts = [0,0,0];
  for (const [index, q] of items.entries()) {
    const prompt = questions[index];
    assert.equal(q.id, index + 1);
    const [u,n] = q.ref.split(".").map(Number);
    assert.equal(marks[index].lesson, catalogue[u-1].points[n-1].title);
    if (isSprint) {
      assert.ok(q.why.length >= 22);
      sprintPoints.add(q.ref);
      if (q.also) {
        const [unit, point] = q.also.split(".").map(Number);
        assert.equal(marks[index].related.point, q.also);
        assert.equal(marks[index].related.lesson, catalogue[unit-1].points[point-1].title);
        sprintPoints.add(q.also);
      }
    }
    assert.ok(q.stem && q.answer && q.why.length >= 8);
    assert.equal(marks[index].why, q.why);
    assert.deepEqual(prompt.options, q.options);
    assert.equal(prompt.stem, q.stem);
    if (!/^第 \d+ 空$/.test(q.stem)) {
      assert.ok(!unique.has(q.stem), q.stem);
      unique.add(q.stem);
    }
    if (q.id >= 11 && q.id <= 25) {
      assert.deepEqual(q.options, []);
      assert.ok(q.answer.split(/\s+/).length <= 2);
      const variant = [...keys];
      variant[index] = " " + q.answer.toUpperCase().replaceAll("'", "’").replace(" ", "  ") + " ";
      assert.equal(assess(number, variant).score, 100);
    } else {
      assert.equal(q.options.length, 3);
      assert.equal(new Set(q.options).size, 3);
      assert.ok(q.options.includes(q.answer) && q.options.every(Boolean));
      counts[q.options.indexOf(q.answer)]++;
    }
    for (const value of ["", ...q.options.filter(v => v !== q.answer)]) {
      const wrong = [...keys];
      wrong[index] = value;
      assert.equal(assess(number, wrong).score, 100 - prompt.points);
    }
  }
  assert.deepEqual(counts.sort(), [8,8,9]);
  const expected = isSprint ? sprintBands : writtenBands;
  const totals = expected.map(() => 0);
  prompts.sections.forEach((s, j) => {
    totals[writtenSkillFor(j)] += s.questions.reduce((sum, q) => sum + q.points, 0);
  });
  assert.deepEqual(totals, expected);
}
assert.deepEqual(sprintPoints, new Set(catalogue.flatMap((unit, i) =>
  unit.points.map((_, j) => (i+1) + "." + String(j+1).padStart(2, "0")))));
console.log("Written finals passed: 30 papers, 750 choices, 450 short fills, 1200 solutions and 36 A4 files.");

// Count distinct exams, not mentions in the explanations, secondary tags or essays.
const primary = new Map([...sprintPoints].map(ref => [ref, new Set()]));
const studentText = [];
const correctAnswers = new Set();
for (let number = 1; number <= 40; number++) {
  const paper = getPaper(number);
  const { marks, scripts } = assess(number, Array(70).fill(""));
  const units = new Set();
  studentText.push(...scripts);
  for (const section of paper.sections) {
    studentText.push(section.passage, ...section.bank);
    for (const q of section.questions) {
      const mark = marks[q.id - 1];
      primary.get(mark.point).add(number);
      units.add(mark.point[0]);
      assert.ok(mark.why.length >= 30, `Brief explanation at ${number}/${q.id}`);
      studentText.push(q.stem, ...q.options, mark.script, ...mark.answers);
      for (const answer of mark.answers) correctAnswers.add(answer.toLowerCase());
    }
  }
  assert.equal(units.size, 8);
}
assert.equal(primary.size, 388);
for (const [ref, papers] of primary) assert.ok(papers.size >= 2, `Need another paper for U${ref}`);
const vocabulary = new Set(studentText.join("\n").toLowerCase().match(/[a-z]+(?:['-][a-z]+)*/g));
for (const unit of catalogue) {
  for (const { terms } of unit.points) {
    for (const [term] of terms) {
      if (!term.includes(" ")) assert.ok(vocabulary.has(term.toLowerCase())
        || (term === "e-book" && vocabulary.has("e-books")), `Missing vocabulary: ${term}`);
    }
  }
}
for (const term of ["develop", "smartphone", "kid", "slippery", "convenient", "get a good name",
  "take care of the earth", "do chores for mum", "write down the findings"]) {
  assert.ok([...correctAnswers].some(a => (" " + a + " ").includes(" " + term + " ")), term);
}
assert.doesNotMatch(studentText.join("\n"),
  /\b(?:may have been|had never met|had (?:they|the children) taken|were going home|was making noodles)\b/i);
const listening = Array.from({ length: 10 }, (_, i) => assess(i+1, Array(70).fill("")).marks.slice(0, 20)).flat();
assert.ok(listening.some(mark => mark.point === "5.38" && /\bwill\b/i.test(mark.script) && /\bwheel\b/i.test(mark.script)));
console.log("Revision checked: every catalogue point is a primary target on at least two distinct papers.");
