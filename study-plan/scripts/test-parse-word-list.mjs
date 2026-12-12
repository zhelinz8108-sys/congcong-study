// Exercise the real parser and normalization without creating a database client.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);
const modules = new Map([["server-only", {}], ["@/server/study-writes", {}]]);
function load(id) {
  if (modules.has(id)) return modules.get(id);
  if (id.startsWith("node:")) return require(id);
  const source = readFileSync(new URL("../src/" + id.slice(2) + ".ts", import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  });
  const exports = {};
  new Function("exports", "require", outputText)(exports, load);
  modules.set(id, exports);
  return exports;
}

const { parseWords } = load("@/server/parse-word-list");
const entry = (word, meaning, phonetic = "") => ({ word, meaning, phonetic });
assert.deepEqual(parseWords([
  "\uFEFFword,中文释义", "united,联合的", "page,页", "lesson,课", "I,我", '"apple","苹果"',
  'home,"家,住所"', 'quote,"他说""你好"""', 'book,"书本\n预订"', "nothing,", "APPLE,重复",
].join("\r\n"), "list.CSV"), [
  entry("united", "联合的"), entry("page", "页"), entry("lesson", "课"), entry("I", "我"),
  entry("apple", "苹果"), entry("home", "家,住所"), entry("quote", '他说"你好"'), entry("book", "书本\n预订"),
]);
assert.deepEqual(parseWords("中文\t音标\t单词\n猫\t/kæt/\tcat\r狗\t/dɒɡ/\tdog", "词汇.tsv"), [
  entry("cat", "猫", "/kæt/"), entry("dog", "狗", "/dɒɡ/"),
]);
assert.deepEqual(parseWords("cat,/kæt/,猫\ndog,狗,/dɒɡ/\n\nmissing,\"unfinished", "words.csv"), [
  entry("cat", "猫", "/kæt/"), entry("dog", "狗", "/dɒɡ/"),
]);
assert.deepEqual(parseWords([
  "Unit 1 我的朋友", "Lesson 21 开学", "Page 123 第三章", "2. lesson [ˈlesn] 课",
  "cat* [kæt] 名 猫；猫科 搭配 pet cat", "run /rʌn/ 跑", "apple* [ˈæpl] 苹果", "united 联合的",
  "a 一个", "school bus — 校车", "1、page\t页", "go  去", "word0 - 释义", "hello，问好", "day;日",
].join("\n"), "textbook.pdf"), [
  entry("lesson", "课", "/ˈlesn/"), entry("cat", "猫", "/kæt/"), entry("run", "跑", "/rʌn/"),
  entry("apple", "苹果", "/ˈæpl/"), entry("united", "联合的"), entry("a", "一个"),
  entry("school bus", "校车"), entry("page", "页"), entry("go", "去"), entry("word0", "释义"),
  entry("hello", "问好"), entry("day", "日"),
]);
assert.deepEqual(parseWords("It's 它是\nit’s 它是\nＩＴ’Ｓ 它是\n\nbroken\nno-meaning\n只有中文", "list.txt"), [
  entry("It's", "它是"),
]);
const large = Array.from({ length: 10_005 }, (_, i) => "word" + i + ",释义").join("\n");
for (const filename of ["large.csv", "large.txt"]) {
  const result = parseWords(large, filename);
  assert.equal(result.length, 10_001);
  assert.equal(result.at(-1).word, "word10000");
}
console.log("Word list parsing passed for CSV, TSV, textbook text, normalization and overflow detection.");
