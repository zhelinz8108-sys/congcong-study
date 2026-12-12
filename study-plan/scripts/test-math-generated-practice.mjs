// Offline checks. Only the dependencies supplied below may be loaded.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

function load(file, dependencies = {}) {
  const source = readFileSync(new URL("../" + file, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  new Function("exports", "require", outputText)(exports, name => {
    assert.ok(Object.hasOwn(dependencies, name), name);
    return dependencies[name];
  });
  return exports;
}

const bank = load("src/lib/math-generated-practice.ts");
const groups = bank.MATH_GENERATED_UNITS.flatMap(unit =>
  bank.MATH_GENERATED_DIFFICULTIES.map(({ key }) => bank.generateMathQuestions(unit.id, key)),
);
const questions = groups.flat();
const scope = "math:generated:v1";
const requests = [];
const client = { async query(sql, args) {
  requests.push({ sql, args });
  return { rows: [] };
} };
const records = load("src/server/first-submission.ts", {
  "server-only": {}, "@/server/dot/rounds": {}, "@/lib/db": { pool: client },
});
const saved = [];
let generatedGroups = 0;
const route = load("src/app/api/math/generated-practice/route.ts", {
  "next/server": { NextResponse: Response },
  "@/server/holiday-math-700/http": { holidayAccess: () => null, holidayBody: req => req.body, holidayHeaders: {} },
  "@/server/grade6-bank/http": { bankProfile: () => ({ id: "test" }) },
  "@/server/first-submission": {
    firstSubmissions: records.firstSubmissions,
    saveFirstSubmission: async (student, key, id, answer, grade, _client, round) => {
      saved.push({ student, key, id, round });
      return { answer, feedback: grade(answer) };
    },
  },
  "@/lib/math-generated-practice": {
    ...bank,
    generateMathQuestions(...args) {
      generatedGroups++;
      return bank.generateMathQuestions(...args);
    },
  },
});

test("all question IDs reproduce the original 2400 questions and grading data", () => {
  assert.equal(new Set(questions.map(q => q.id)).size, 2400);
  // Fingerprint the pre-refactor batch output including answers and explanations.
  assert.equal(createHash("sha256").update(JSON.stringify(questions)).digest("hex"),
    "94c35a3bfcbc2dd2e6e96221f75ccfb5de8b18bbfcf36484ecafc03282a85212");
  for (const question of questions) assert.deepEqual(bank.generatedMathQuestionById(question.id), question);
});

test("empty selection skips SQL, selected IDs are parameters, legacy reads keep their scope", async () => {
  assert.deepEqual(await records.firstSubmissions("test", scope, undefined, []), {});
  assert.equal(requests.length, 0);
  const ids = ["a'b", "unit-8-super-5"];
  await records.firstSubmissions("test", scope, undefined, ids);
  const { sql, args } = requests.at(-1);
  assert.match(sql, /ANY\(\$3::text\[\]\)/);
  assert.ok(!sql.includes(ids[0]));
  assert.deepEqual(args, ["test", scope, ids]);
  await records.firstSubmissions("test", scope, client);
  assert.doesNotMatch(requests.at(-1).sql, /ANY/);
  assert.deepEqual(requests.at(-1).args, ["test", scope]);
});

test("GET scopes each read to the displayed 100 questions and keeps answers private", async () => {
  for (const group of groups) {
    const { unitId: unit, difficulty } = group[0];
    const response = await route.GET({ nextUrl: { searchParams: new URLSearchParams({ unit, difficulty }) } });
    assert.equal(response.status, 200);
    const ids = group.map(q => q.id);
    assert.deepEqual(requests.at(-1).args, ["test", scope, ids]);
    const result = await response.json();
    assert.deepEqual(result.questions.map(q => q.id), ids);
    assert.equal(ids.length, 100);
    for (const q of result.questions) {
      for (const field of ["answer", "explanation", "acceptableAnswers", "wrongReasons"]) assert.ok(!(field in q));
    }
  }
});

function post(id, value = "1") {
  return route.POST({ body: { question_id: id, value }, headers: new Headers({ "x-practice-round": "round" }) });
}
test("malformed IDs are rejected without writes or batch generation", async () => {
  const before = generatedGroups;
  for (const id of [null, 123, {}, ["unit-1-medium-1"], "", "unit-1-medium-01", "unit-0-medium-1",
    "unit-1-medium-0", "unit-9-hard-100", "unit-2-easy-1", "unit-1-hard-101", "unit-1-super-5x",
    " unit-1-super-1", "unit-1-hard-12\n", "unit-1-hard-1.2", "unit-1-super-1-extra"]) {
    assert.equal(bank.generatedMathQuestionById(id), undefined);
    assert.equal((await post(id)).status, 404);
  }
  assert.equal(saved.length, 0);
  assert.equal(generatedGroups, before);
});

test("POST grades the selected question and forwards the round without generating a batch", async () => {
  const before = generatedGroups;
  for (const group of groups) {
    const { id, answer, explanation } = group.at(-1);
    const response = await post(id, answer);
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.isCorrect, true);
    assert.equal(result.locked, true);
    assert.equal(result.feedback.explanation, explanation);
    assert.deepEqual(saved.at(-1), { student: "test", key: scope, id, round: "round" });
  }
  assert.equal(generatedGroups, before);
});
