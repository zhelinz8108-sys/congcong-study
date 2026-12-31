import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { brotliDecompressSync } from "node:zlib";
import ts from "typescript";
import { loadHolidayTestModule } from "./holiday-math-test-utils.mjs";

// Run the release reader and grader in memory. No database, network or learner records.
const nativeRequire = createRequire(import.meta.url);
const assets = nativeRequire("../src/data/grade-six-reviews.json");
const envelope = await loadHolidayTestModule("src/server/english-six-knowledge-envelope.ts");
function loadServer(name, dependencies) {
  const source = readFileSync("src/server/" + name + ".ts", "utf8");
  const code = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true,
  } }).outputText;
  const exports = {};
  new Function("exports", "require", code)(exports, specifier => {
    if (specifier === "server-only") return {};
    if (specifier === "@/data/grade-six-reviews.json") return assets;
    if (Object.hasOwn(dependencies, specifier)) return dependencies[specifier];
    return nativeRequire(specifier);
  });
  return exports;
}

const reviews = loadServer("grade-six-reviews", {
  "@/data/math-final-choice-print.json": nativeRequire("../src/data/math-final-choice-print.json"),
  "./english-six-knowledge-envelope": envelope,
  "./review-file-cache": loadServer("review-file-cache", {}),
  "@/lib/math-final-exams": {},
  "@/data/math-atlas-index.json": [],
});
const { grammarDirectory, grammarTopic, gradeSixGrammar } = loadServer("english-six-grammar", {
  "./grade-six-reviews": reviews,
});
const pdf = assets.find(asset => asset.id === "pep-six-grammar");
const bytes = await reviews.readReviewFile({ id: pdf.id + "-reader", sha256: pdf.readerSha256 });
const { topics } = JSON.parse(brotliDecompressSync(bytes).toString());
const directory = await grammarDirectory();
assert.deepEqual(directory.map(t => t.questionIds.length), [31, 17, 24, 23, 20, 17, 16, 22, 20, 22, 25, 20]);
assert.equal(await grammarTopic("7-1"), undefined);
await assert.rejects(gradeSixGrammar("unknown", "A"));
let fields = 0;
for (const [i, topic] of topics.entries()) {
  assert.equal(topic.id, Math.floor(i / 2 + 1) + "-" + (1 + i % 2));
  const lesson = await grammarTopic(topic.id);
  assert.ok(lesson.notes.length >= 3 && lesson.tip && lesson.goal);
  assert.deepEqual(lesson.questions.map(q => q.id), directory[i].questionIds);
  assert.doesNotMatch(JSON.stringify(lesson), /"(accepted|explanation|answer)":/);
  for (const [j, q] of topic.questions.entries()) {
    assert.equal(q.id, "pep-" + topic.id + "-" + (j + 1));
    assert.ok(q.explanation && q.prompt && q.group);
    fields += q.accepted.length;
    if (q.options.length) {
      assert.equal(new Set(q.options).size, 3);
      for (const letter of "ABC") {
        const feedback = await gradeSixGrammar(q.id, letter);
        assert.equal(feedback.correct, letter === q.accepted[0][0], q.id);
      }
      await assert.rejects(gradeSixGrammar(q.id, "D"));
    } else {
      const answers = q.accepted.map(variants => variants[0]);
      assert.equal(q.prompt.split("___").length - 1, answers.length);
      assert.ok((await gradeSixGrammar(q.id, answers)).correct, q.id);
      await assert.rejects(gradeSixGrammar(q.id, answers.slice(1)));
      for (const [k, variants] of q.accepted.entries()) {
        const input = [...answers];
        input[k] = " ";
        await assert.rejects(gradeSixGrammar(q.id, input));
        input[k] = "incorrect";
        const miss = await gradeSixGrammar(q.id, input);
        assert.equal(miss.correct, false);
        assert.equal(miss.score, answers.length - 1);
        assert.equal(miss.fields[k].correct, false);
        for (const text of variants) {
          input[k] = " " + text.toUpperCase().replaceAll("'", "’") + " ";
          assert.ok((await gradeSixGrammar(q.id, input)).correct, q.id);
        }
      }
    }
  }
}
assert.equal(fields, 452);
console.log("PEP grammar verified: 12 topics, 257 questions, 452 fields. No learner writes.");
