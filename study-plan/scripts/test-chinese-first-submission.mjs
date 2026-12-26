import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { verifySix } from "./test-chinese-six.mjs";
import { appRoot } from "./holiday-math-test-utils.mjs";

const { lib, server, bankModule } = verifySix();
const item = bankModule.sixPrivateItem("sentence-01"), question = item.questions[0];
const old = { id: "old", itemId: item.id, startedAt: "2020-01-01", responses: { [question.id]: { value: "第一次保留的答案", submittedAt: "2020-01-02", correct: null, selfScore: "full" } } };
const newer = { id: "new", itemId: item.id, startedAt: "2021-01-01", responses: { [question.id]: { value: "后来的答案", submittedAt: "2021-01-02", correct: null } } };
const state = { attempts: { new: newer, old }, current: { [item.id]: "new" }, reviewed: [] };
const snapshot = JSON.stringify(state);
assert.equal(lib.sixFirstAttempt(state, item.id).responses[question.id].value, old.responses[question.id].value);
assert.equal(lib.sixAttemptStats(lib.sixFirstAttempt(state, item.id), item.questions.length).evaluated, 0);
assert.throws(() => server.transitionSixProgress(state, { action: "answer", itemId: item.id, attemptId: "new", questionId: question.id, value: "覆盖" }), /永久锁定/);
assert.deepEqual(server.transitionSixProgress(state, { action: "start", itemId: item.id }), state);
assert.equal(JSON.stringify(state), snapshot);

await import("./test-chinese-reading-submissions.mjs");

// Exercise production fail-closed with fallback explicitly enabled, using an
// isolated process object and filesystem mocks; no actual env or data changes.
const require = createRequire(import.meta.url);
const isolatedSix = { exports: {} };
let filesystemCalls = 0;
const isolatedSixCode = ts.transpileModule(readFileSync(path.join(appRoot, "src/server/chinese-six-progress.ts"), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
new Function("require", "module", "exports", "process", isolatedSixCode)(specifier => {
  if (specifier === "server-only") return {};
  if (specifier === "@/lib/db") return { pool: { connect: async () => { throw new Error("must not connect after schema failure"); } } };
  if (specifier === "@/lib/cloud-progress-schema") return { ensureCloudProgressSchema: async () => { throw new Error("isolated schema failure"); } };
  if (specifier === "@/lib/local-fallback") return { localDataFallbackAllowed: () => true };
  if (specifier === "node:fs/promises") return Object.fromEntries(["mkdir", "readFile", "rename", "writeFile"].map(name => [name, async () => { filesystemCalls++; throw new Error("filesystem forbidden in this test"); }]));
  if (specifier === "@/lib/chinese-six") return lib;
  if (specifier === "./chinese-six-bank") return bankModule;
  return require(specifier);
}, isolatedSix, isolatedSix.exports, { env: { NODE_ENV: "production" }, cwd: () => appRoot });
await assert.rejects(isolatedSix.exports.sixStudentProgress("isolated-prod-outage", { action: "start", itemId: item.id }), /isolated schema failure/);
assert.equal(filesystemCalls, 0);
console.log(JSON.stringify({ chineseSix: "permanent cross-attempt lock", checks: "server grading, private public DTO, same student replay, concurrent replay, account separation, retained legacy lock, no self-scoring", studentWrites: 0 }));
