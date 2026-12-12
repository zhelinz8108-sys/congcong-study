import assert from "node:assert/strict";
import { loadHolidayTestModule as loadModule } from "./holiday-math-test-utils.mjs";

const base = "src/app/subjects/[id]/vocab/";
const { groupWordBooks, parsePreview, practiceWords } = await loadModule(base + "vocabulary.ts");
const { cleanMeaning, getWordUsageExamples } = await loadModule(base + "word-usage.ts");

const [primary, junior, senior] = ["新东方小学1200词", "新东方初中2000词", "新东方高中7000词"];
const units = Object.freeze([
  { group_name: senior, sort_order: 1, word_count: 5 },
  { group_name: primary, sort_order: 2, word_count: 7 },
  { group_name: primary, sort_order: 1, word_count: 2 },
  { group_name: "", sort_order: 1 },
  { group_name: junior, sort_order: 1, word_count: 1 },
]);
const books = groupWordBooks(units);
assert.deepEqual(books.map(book => book.groupName), [primary, junior, senior, "未分组"]);
assert.deepEqual(books.map(book => book.totalWords), [9, 1, 5, 0]);
assert.deepEqual(books[0].units, [units[2], units[1]]);
assert.deepEqual(groupWordBooks([]), []);

const subject = { id: "en", totalWords: 17, unassignedCount: 2 };
const withCustom = groupWordBooks(units, subject);
const customBook = withCustom.at(-1);
assert.equal(customBook.groupName, "自定义单词");
assert.equal(customBook.totalWords, 2);
assert.equal(customBook.units[0].subject_id, "en");
assert.equal(groupWordBooks([], { ...subject, unassignedCount: 0 }).length, 0);
assert.equal(groupWordBooks([], { ...subject, totalWords: 2 }).length, 1);
assert.equal(groupWordBooks(units, { id: "en", totalWords: 17 }).at(-1).totalWords, 2);
const originalWords = Object.freeze([
  Object.freeze({ id: "real", unit_id: "u1" }),
  Object.freeze({ id: "imported", unit_id: null }),
]);
const projected = practiceWords(originalWords, withCustom);
assert.equal(projected[0], originalWords[0]);
assert.equal(projected[1].id, "imported");
assert.equal(projected[1].unit_id, customBook.units[0].id);
assert.equal(originalWords[1].unit_id, null);
const collision = groupWordBooks([{ id: customBook.units[0].id, group_name: customBook.groupName }], subject);
assert.notEqual(collision[0].groupName, collision[1].groupName);
assert.notEqual(collision[0].units[0].id, collision[1].units[0].id);

const preview = Array.from({ length: 501 }, (_, i) => ({ word: "word" + i, meaning: "释义", phonetic: "/a/" }));
assert.deepEqual(parsePreview({ parsed: 501, preview }), preview);
assert.deepEqual(parsePreview({ words: preview }), preview);
assert.throws(() => parsePreview({ parsed: 501, preview: preview.slice(0, 500) }), /不完整/);
assert.throws(() => parsePreview({ parsed: 0, preview: [] }), /没有识别/);

assert.equal(cleanMeaning("n. 苹果；苹果"), "苹果");
const sentence = { english: "I eat an apple.", chinese: "我吃一个苹果。" };
const examples = getWordUsageExamples({ word: "apple", meaning: "n. 苹果" }, primary, sentence);
assert.equal(examples[0].phrase, sentence.english);
assert.ok(examples.length > 1 && examples.length <= 4);
assert.deepEqual(getWordUsageExamples({ word: "", meaning: "" }), []);
assert.doesNotThrow(() => getWordUsageExamples({ word: "constructor", meaning: "建筑工人" }));
console.log("Vocabulary grouping, complete previews, and usage examples passed.");
