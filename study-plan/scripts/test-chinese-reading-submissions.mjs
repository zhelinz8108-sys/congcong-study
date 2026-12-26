import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import ts from "typescript";
import { appRoot } from "./holiday-math-test-utils.mjs";

// Mock storage is confined to this process; no real student writes, HTTP or env
// propagation. Shared insert-only store concurrency is separately tested.
const require = createRequire(import.meta.url), cache = new Map(), saved = new Map();
let legacy = [], serial = Promise.resolve(), legacyReadError = false;
const key = (student, scope, id) => JSON.stringify([student, scope, id]);
function load(file) {
  const filename = path.resolve(appRoot, file);
  if (cache.has(filename)) return cache.get(filename);
  const loaded = { exports: {} }; cache.set(filename, loaded.exports);
  const code = ts.transpileModule(readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText;
  function dependency(specifier) {
    if (specifier === "server-only") return {};
    if (specifier === "@/lib/cloud-progress-schema") return { ensureCloudProgressSchema: async () => {} };
    if (specifier === "@/lib/local-fallback") return { localDataFallbackAllowed: () => false };
    if (specifier === "@/lib/db") return { pool: { query: async sql => { assert.match(sql, /^SELECT payload/); if (legacyReadError) throw new Error("isolated history read failure"); return { rows: [{ payload: legacy }] }; } } };
    if (specifier === "./first-submission") return {
      firstSubmissions: async (student, scope) => Object.fromEntries([...saved].filter(([k]) => { const [s, sc] = JSON.parse(k); return s === student && sc === scope; }).map(([k, record]) => [JSON.parse(k)[2], record])),
      saveFirstSubmission: (student, scope, id, answer, grade, retained) => {
        const action = serial.then(async () => {
          const idKey = key(student, scope, id); const prior = saved.get(idKey);
          if (prior) return { ...prior, replayed: true };
          const record = retained ?? { answer, feedback: await grade(answer), submittedAt: new Date().toISOString() };
          saved.set(idKey, record); return { ...record, replayed: Boolean(retained) };
        }); serial = action.catch(() => {}); return action;
      },
    };
    if (specifier.startsWith("@/") || specifier.startsWith(".")) {
      let target = specifier.startsWith("@/") ? path.join(appRoot, "src", specifier.slice(2)) : path.resolve(path.dirname(filename), specifier);
      if (!path.extname(target)) target += ".ts";
      return load(target);
    }
    return require(specifier);
  }
  new Function("require", "module", "exports", code)(dependency, loaded, loaded.exports); return loaded.exports;
}
const reading = load("src/server/chinese-reading-progress.ts"), source = load("src/lib/chinese-reading.ts");
const examples = JSON.parse(readFileSync(path.join(appRoot, "scripts/fixtures/reading-short-examples.json"), "utf8"));
let total = 0, shortCount = 0;
for (const passage of source.CHINESE_READING_PASSAGES) {
  const publicPassage = reading.readingPublicPassage(passage.id);
  for (const q of publicPassage.questions) for (const privateKey of ["answer", "acceptedAnswers", "explanation", "scoringPoints", "template", "mistakeTags", "shortGrade", "rubric", "points"]) assert.equal(q[privateKey], undefined);
  for (const q of passage.questions) {
    total++;
    const grade = answer => reading.gradeReadingSubmission(passage.id, q.id, answer);
    const model = grade(q.answer);
    assert.equal(model.isCorrect, true, q.id);
    if (q.type !== "short") {
      assert.equal(model.shortGrade, undefined);
      continue;
    }
    shortCount++;
    const [paraphrase, weak] = examples[q.id];
    for (const full of [model.shortGrade, grade(paraphrase).shortGrade]) {
      assert.equal(full.score, 3, q.id);
      assert.equal(full.maxScore, 3);
      assert.equal(new Set(full.points.map(p => p.label)).size, 3);
      for (const p of full.points) assert.ok(p.earned && p.evidence && !p.tip, q.id);
    }
    assert.ok(grade(weak).shortGrade.score <= 1, q.id);
    for (const generic of ["他很认真。", "他聪明善良。", "他是个好孩子，他很努力。", "这体现了作者对人物的喜爱之情，表达了他的沉着聪明、善良体贴和认真负责。"]) {
      assert.ok(grade(generic).shortGrade.score <= 1, q.id);
    }
    for (const answer of [q.prompt, passage.body, "我不知道，描写得生动形象，告诉我们要努力学习，做个有爱心的人。"]) {
      const empty = grade(answer);
      assert.equal(empty.isCorrect, false, q.id);
      assert.equal(empty.shortGrade.score, 0, q.id);
      for (const p of empty.shortGrade.points) assert.ok(!p.earned && p.tip && !p.evidence, q.id);
    }
  }
}
assert.equal(shortCount, 93);
assert.equal(shortCount, Object.keys(examples).length);
const passage = source.CHINESE_READING_PASSAGES[0], q = passage.questions.find(q => q.type === "choice");
assert.deepEqual((await reading.readingStudentResults("isolated", passage.id)).records, {});
assert.throws(() => reading.gradeReadingSubmission(passage.id, q.id, "invalid choice"), /有效选项/);
// Revised exercises must preserve original questions for first answers already on file.
for (const position of [0, 1, 3]) {
  const current = passage.questions[position], previous = source.previousReadingQuestion(current.id);
  assert.ok(previous && previous.template !== current.template);
  const student = "saved-before-revision-" + position;
  const before = { answer: previous.options?.[1] ?? "旧答案", submittedAt: "2025-03-03",
    feedback: { ...previous, isCorrect: false } };
  saved.set(key(student, reading.CHINESE_READING_SCOPE, current.id), before);
  const snapshot = JSON.stringify(before);
  const review = await reading.readingStudentResults(student);
  const locked = review.records[current.id];
  assert.equal(locked.answer, before.answer);
  assert.equal(locked.feedback.answer, previous.answer);
  assert.equal(locked.previousQuestion.prompt, previous.prompt);
  assert.deepEqual(locked.previousQuestion.options, previous.options);
  assert.equal(review.mistakes[0].questionPrompt, previous.prompt);
  assert.equal(JSON.stringify(before), snapshot);
  const fresh = await reading.submitReadingResponse("after-revision", passage.id, current.id, current.answer);
  assert.equal(fresh.feedback.isCorrect, true);
  assert.equal(fresh.records[current.id].previousQuestion, undefined);
}
const wrong = q.options.find(value => value !== q.answer);
const submitted = await reading.submitReadingResponse("isolated", passage.id, q.id, wrong);
assert.equal(submitted.feedback.isCorrect, false);
const [changed, concurrent] = await Promise.all([
  reading.submitReadingResponse("isolated", passage.id, q.id, q.answer),
  reading.submitReadingResponse("isolated", passage.id, q.id, q.answer),
]);
assert.equal(changed.answer, wrong); assert.equal(concurrent.answer, wrong);
assert.equal(changed.replayed, true); assert.equal(changed.feedback.isCorrect, false);
assert.equal((await reading.readingStudentResults("isolated", passage.id)).records[q.id].answer, wrong);
assert.deepEqual((await reading.readingStudentResults("other-student", passage.id)).records, {});
legacy = [{ id: `subject:${passage.id}:${q.id}`, passageId: passage.id, questionId: q.id, response: wrong, updatedAt: "2021-02-03T00:00:00Z" }];
const historical = await reading.submitReadingResponse("historical", passage.id, q.id, q.answer);
assert.equal(historical.answer, wrong); assert.equal(historical.submittedAt, legacy[0].updatedAt); assert.equal(historical.replayed, true);
// A retained mistake stays wrong even when its text is accepted by the current
// grader. Historical outcomes must never be recomputed by the new lock layer.
legacy = [{ passageId: passage.id, questionId: q.id, response: q.answer, updatedAt: "2021-02-03T00:00:00Z" }];
const retainedRead = await reading.readingStudentResults("retained-old-mistake", passage.id);
assert.equal(retainedRead.records[q.id].feedback.isCorrect, false);
const retainedSaved = await reading.submitReadingResponse("retained-old-mistake", passage.id, q.id, q.answer);
assert.equal(retainedSaved.feedback.isCorrect, false);
assert.equal(retainedSaved.replayed, true);
const shortQuestion = passage.questions.find(value => value.type === "short");
assert.ok(shortQuestion);
legacy = [{ passageId: passage.id, questionId: shortQuestion.id, response: shortQuestion.answer, updatedAt: "2021-02-03T00:00:00Z" }];
assert.equal((await reading.readingStudentResults("old-open-response", passage.id)).records[shortQuestion.id].feedback.isCorrect, null);
const oldMark = (await reading.readingStudentResults("old-open-response", passage.id)).records[shortQuestion.id].feedback;
assert.equal(oldMark.shortGrade.historical, true);
assert.equal(oldMark.shortGrade.score, 3);
legacy[0].answer = "另一版题目的答案";
assert.equal((await reading.readingStudentResults("old-edition", passage.id)).records[shortQuestion.id].feedback.shortGrade, undefined);
legacy = [];
const photo = "read-lab-gallery", question = photo + "-q3";
const estimate = value => reading.gradeReadingSubmission(photo, question, value).shortGrade;
const fullAnswer = "可展照片中包含了可上网的，扣掉它们，57-31=26张。";
assert.equal(estimate("26").score, 0);
assert.equal(estimate("５７－３１＝２６ 张").score, 2);
assert.equal(estimate("不是26张").score, 0);
assert.equal(estimate("可展的并不包括上网的，57-31=29张。").score, 0);
assert.throws(() => estimate("   "), /请填写/);
assert.throws(() => estimate("答".repeat(8001)), /8000/);
const allocation = answer => reading.gradeReadingSubmission(photo, photo + "-q6", answer).shortGrade;
for (const plan of ["9、11、10", "9、12、9", "老店九张、石巷九张、河埠十二张"]) {
  assert.equal(allocation("不行，石巷只有9张。可以选" + plan + "，各组至少9张，都没超过上限。").score, 3);
}
assert.equal(allocation("我选石巷9张，河埠11张，老店10张，合计30张。每组至少9张，不超过各组可上网的数量。").score, 2);
assert.equal(allocation("石巷10张、河埠10张、老店10张，三组都至少9张且没有超过上限。").score, 1);
assert.ok(allocation("不行，石巷只有9张。9、12、10，各组至少9张，都没超过上限。").score < 3);
const revise = (student, value) => reading.checkReadingRevision(student, photo, question, value);
await assert.rejects(revise("writer", "26张"), /请先提交/);
const first = await reading.submitReadingResponse("writer", photo, question, "26张");
assert.equal(first.feedback.isCorrect, false);
assert.deepEqual(first.feedback.shortGrade.points.map(p => p.earned), [false, false, true]);
assert.equal(first.feedback.shortGrade.points[2].evidence, "26张");
const frozen = JSON.stringify([...saved]);
const revised = await revise("writer", fullAnswer);
assert.deepEqual(Object.keys(revised), ["shortGrade"]);
assert.equal(revised.shortGrade.score, 3);
await assert.rejects(revise("different-child", fullAnswer), /请先提交/);
await assert.rejects(reading.checkReadingRevision("writer", passage.id, question, "26张"), /请先提交/);
await assert.rejects(reading.checkReadingRevision("writer", photo, "constructor", "26张"), /请先提交/);
await assert.rejects(reading.checkReadingRevision("isolated", passage.id, q.id, q.answer), /本题/);
const replay = await reading.submitReadingResponse("writer", photo, question, fullAnswer);
assert.equal(replay.replayed, true);
assert.equal(replay.feedback.shortGrade.score, 1);
assert.equal(JSON.stringify([...saved]), frozen);
const review = (await reading.readingStudentResults("writer")).mistakes;
assert.equal(review.length, 1);
assert.equal(review[0].response, "26张");
assert.equal(review[0].shortGrade.score, 1);
await reading.submitReadingResponse("other-writer", photo, question, fullAnswer);
assert.equal((await reading.readingStudentResults("other-writer")).mistakes.length, 0);
const prior = { answer: fullAnswer, submittedAt: "2025-01-01", feedback: { ...first.feedback, shortGrade: undefined, isCorrect: null } };
saved.set(key("prior", reading.CHINESE_READING_SCOPE, question), prior);
const original = JSON.stringify(prior);
const projected = (await reading.readingStudentResults("prior", photo)).records[question];
assert.equal(projected.feedback.shortGrade.historical, true);
assert.equal(projected.feedback.shortGrade.score, 3);
assert.equal(JSON.stringify(prior), original);
assert.equal((await reading.readingStudentResults("isolated")).mistakes.length, 1);
// Database history failure must not unlock an old answer or seed a new score.
legacyReadError = true;
const savedCountBeforeFailure = saved.size;
await assert.rejects(reading.readingStudentResults("isolated", passage.id), /isolated history read failure/);
await assert.rejects(reading.submitReadingResponse("isolated-db-failure", passage.id, q.id, q.answer), /isolated history read failure/);
assert.equal(saved.size, savedCountBeforeFailure);
legacyReadError = false;
console.log("Verified private reading answers, grading, legacy and current locks, replay and history failures across " + total + " questions.");
