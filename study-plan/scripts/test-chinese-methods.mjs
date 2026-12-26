import assert from "node:assert/strict";
import { loadHolidayTestModule as load } from "./holiday-math-test-utils.mjs";

const { directory, lessons } = await load("src/lib/chinese-methods/catalogue.ts");
const { CHINESE_READING_TOPICS: topics, CHINESE_READING_PASSAGES: passages, featuredReadings, gradeChineseReadingQuestion } =
  await load("src/lib/chinese-reading.ts");
const unique = values => assert.equal(new Set(values).size, values.length);
unique(directory.map(entry => entry.id));
unique(directory.map(entry => entry.title));
unique(passages.map(p => p.id));
unique(passages.flatMap(p => p.questions.map(q => q.id)));
assert.deepEqual(new Set(directory.filter(d => d.topic).map(d => d.topic)), new Set(topics.map(t => t.key)));
for (const [group, size] of Object.entries({ story: 16, information: 10, classics: 4, language: 4, writing: 12 })) {
  assert.ok(lessons[group].length >= size);
  for (const lesson of lessons[group]) {
    const { id, text, question, steps, evidence, reasoning, weak, why, answer, practice } = lesson;
    assert.match(id, /^[a-z]+(?:-[a-z]+)*$/);
    assert.equal(steps.length, 3);
    assert.ok(evidence.length > 0 && practice.checks.length >= 2);
    assert.notEqual(text, practice.text);
    assert.notEqual(weak, answer);
    unique(practice.checks);
    assert.ok([lesson.title, lesson.cue, ...steps, text, question, ...evidence, reasoning, weak, why, answer,
      practice.text, practice.question, practice.hint, practice.answer, ...practice.checks].every(field => field?.trim()), id);
    // The highlighted passages must match real, non-overlapping spans of the original material.
    let end = 0;
    for (const quote of [...evidence].sort((a, b) => text.indexOf(a) - text.indexOf(b))) {
      const start = text.indexOf(quote);
      assert.ok(start >= end, id + " " + quote);
      end = start + quote.length;
    }
    if (group === "story" || group === "information") assert.ok(passages.some(p => p.topicKey === lesson.topic));
    const entry = directory.find(d => d.id === id);
    assert.equal(entry.group, group);
    assert.ok(!("answer" in entry || "practice" in entry));
  }
}
const { reviewMethod } = await load("src/lib/chinese-methods/review.ts");
for (const passage of passages) {
  for (const q of passage.questions) {
    const guide = reviewMethod(passage.id, q.id, passage.topicKey);
    assert.ok(directory.some(entry => entry.id === guide), q.id);
  }
}
assert.equal(reviewMethod("read-story-snow", "read-story-snow-q3", "title"), "story-verb");
assert.equal(reviewMethod("read-lab-rain", "read-lab-rain-q5", "information"), "info-qualifier");
assert.ok(featuredReadings.length >= 4);
for (const p of featuredReadings) {
  assert.ok(passages.includes(p) && topics.some(t => t.key === p.topicKey));
  assert.equal(p.questions.length, 6);
  assert.ok(p.body.length > 350);
  for (const [index, question] of p.questions.entries()) {
    const { id, type, answer, options, prompt, scoringPoints, explanation, template, mistakeTags } = question;
    assert.equal(id, p.id + "-q" + (index + 1));
    assert.ok(prompt && answer && scoringPoints.length >= 2 && explanation && template && mistakeTags.length, id);
    assert.equal(gradeChineseReadingQuestion(question, answer), type === "short" ? null : true);
    if (type === "choice") {
      unique(options);
      assert.equal(options.length, 4);
      assert.deepEqual(options.filter(option => gradeChineseReadingQuestion(question, option)), [answer]);
    }
    if (type === "fill") {
      assert.ok(p.body.includes(answer));
      assert.equal(gradeChineseReadingQuestion(question, "错误答案"), false);
    }
  }
}
console.log("Verified " + directory.length + " lessons, " + topics.length + " topic links and " + passages.length + " reading passages.");
