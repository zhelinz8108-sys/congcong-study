import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { setImmediate as settle } from "node:timers/promises";
import ts from "typescript";

const code = ts.transpileModule(readFileSync("src/lib/cloud-progress.ts", "utf8"), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText;
const scope = "grammar:course:v1";
const key = "lesson";
const success = payload => Response.json({ payload });
function hold() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

// Synthetic storage and network only. No cookie, account or real database is read.
function fixture(handle) {
  const calls = [], data = new Map();
  const document = { cookie: "unrelated=0; congcong_student_profile=one" };
  const storage = {
    getItem: name => data.get(name) ?? null,
    setItem: (name, raw) => data.set(name, raw),
    removeItem: name => data.delete(name),
  };
  const request = async (url, options) => {
    const call = { url, method: "GET", ...options, value: options.body && JSON.parse(options.body).payload };
    calls.push(call);
    return handle(call);
  };
  const exports = {};
  new Function("exports", "window", "document", "fetch", code)(exports, { localStorage: storage }, document, request);
  return { ...exports, calls, storage, data, document, local: () => JSON.parse(data.get(key) ?? "null") };
}

{
  const f = fixture(() => success(null));
  const [first, second] = await Promise.all([f.loadCloudState(scope, key, []), f.loadCloudState(scope, key, [])]);
  assert.deepEqual([first, second], [[], []]);
  assert.deepEqual(f.calls.map(c => c.method), ["GET"], "empty scopes have no initialization write");
  assert.equal(f.calls[0].url, "/api/progress/grammar%3Acourse%3Av1");
  f.data.set(key, "broken");
  await f.loadCloudState(scope, key, []);
  assert.equal(f.calls.length, 2, "later loads refresh and never upload corrupt data");
}

for (const method of ["GET", "PUT"]) {
  const gate = hold();
  const f = fixture(() => gate.promise);
  const task = method === "PUT" ? f.saveCloudState(scope, key, { n: 1 }) : f.loadCloudState(scope, key, {});
  await settle();
  f.data.set(key, '{"n":2}');
  gate.resolve(success({ n: 1 }));
  if (method === "GET") assert.equal((await task).n, 2);
  await settle();
  assert.equal(f.local().n, 2, "another tab's local edit must survive old responses");
}

for (const old of [null, { text: "old" }]) {
  const gate = hold();
  const f = fixture(call => call.method === "GET" ? gate.promise : success(call.value));
  f.data.set(key, '{"text":"legacy"}');
  const loading = f.loadCloudState(scope, key, {});
  await settle();
  f.saveCloudState(scope, key, { text: "new" });
  gate.resolve(success(old));
  assert.deepEqual(await loading, { text: "new" });
  await settle();
  assert.equal(f.local().text, "new");
  assert.deepEqual(f.calls.filter(c => c.method === "PUT").map(c => c.value.text), ["new"]);
}

{
  const first = hold(), second = hold();
  const f = fixture(call => call.value.revision === 0 ? first.promise : second.promise);
  f.saveCloudState(scope, key, { revision: 0 });
  await settle();
  const input = {};
  for (let i = 1; i <= 100; i++) {
    input.revision = i;
    f.saveCloudState(scope, key, input);
  }
  input.revision = -1;
  assert.equal(f.local().revision, 100, "optimistic mirror updated before the network");
  assert.equal(f.calls.length, 1);
  first.resolve(success({ revision: 0 }));
  await settle();
  assert.equal(f.local().revision, 100, "old response did not erase the last keystroke");
  assert.deepEqual(f.calls.map(c => c.value.revision), [0, 100]);
  second.resolve(success({ revision: 100, lessonPractice: { locked: true } }));
  await settle();
  assert.deepEqual(f.local(), { revision: 100, lessonPractice: { locked: true } });
}

{
  const legacy = hold();
  const f = fixture(c => c.method === "GET" ? success(null) : c.value.n === 1 ? legacy.promise : success(c.value));
  f.data.set(key, '{"n":1}');
  const init = f.loadCloudState(scope, key, {});
  await settle();
  f.saveCloudState(scope, key, { n: 2 });
  legacy.resolve(success({ n: 1 }));
  assert.deepEqual(await init, { n: 2 });
  await settle();
  assert.deepEqual(f.calls.map(c => c.method), ["GET", "PUT", "PUT"]);
  assert.equal(f.local().n, 2, "new edits survive legacy migration");
}

{
  let remote = { n: 0 };
  const f = fixture(call => {
    if (call.method === "PUT") remote = call.value;
    return success(remote);
  });
  const results = await Promise.all([1, 2, 3].map(() => f.updateCloudState(scope, key, {}, old => ({ n: old.n + 1 }))));
  assert.deepEqual(results.map(v => v.n), [1, 2, 3], "atomic changes must read the prior accepted value");
  assert.equal(remote.n, 3);
}

{
  const slow = hold();
  const f = fixture(call => call.url.endsWith("/small") ? slow.promise : success(call.value));
  f.saveCloudState("small", key, { text: "中".repeat(14000) });
  f.saveCloudState("other", "other", { text: "中".repeat(12000) });
  f.saveCloudState("large", "large", { text: "中".repeat(23000) });
  await settle();
  assert.deepEqual(f.calls.map(c => c.keepalive), [true, false, false]);
  slow.resolve(success({}));
  await settle();
  f.saveCloudState("other", "other", { text: "中".repeat(12000) });
  await settle();
  assert.equal(f.calls.at(-1).keepalive, true, "keepalive budget is released once complete");
}

{
  let offline = true;
  const f = fixture(call => {
    if (offline) throw new TypeError("Offline");
    return success(call.value ?? { text: "cloud" });
  });
  f.storage.setItem = f.storage.getItem = () => { throw new Error("storage unavailable"); };
  f.saveCloudState(scope, key, { text: "offline edit" });
  await settle();
  offline = false;
  assert.equal((await f.loadCloudState(scope, key, {})).text, "offline edit");
  f.saveCloudState(scope, key, { text: "online edit" });
  await settle();
  assert.equal(f.calls.at(-1).value.text, "online edit");
  assert.equal((await f.loadCloudState(scope, key, {})).text, "cloud");
}

{
  const save = hold();
  const f = fixture(c => c.method === "DELETE" ? new Response(null, { status: 403 }) : save.promise);
  f.saveCloudState(scope, key, { text: "draft" });
  const clear = f.clearCloudState(scope, key);
  await settle();
  assert.deepEqual(f.calls.map(c => c.method), ["PUT"]);
  save.resolve(success({ text: "accepted" }));
  await assert.rejects(clear, /不能清除/);
  assert.equal(f.local().text, "accepted");
}

{
  const slow = hold();
  const f = fixture(() => slow.promise);
  f.saveCloudState(scope, key, { n: 1 });
  await settle();
  f.saveCloudState(scope, key, { n: 2 });
  f.document.cookie = "congcong_student_profile=two";
  f.data.set(key, '{"n":99}');
  slow.resolve(success({ n: 1 }));
  await settle();
  f.saveCloudState(scope, key, { n: 3 });
  assert.deepEqual(await f.loadCloudState(scope, key, {}), {});
  await settle();
  assert.equal(f.calls.length, 1, "queued edits cannot cross a profile switch");
  assert.equal(f.local().n, 99);
}

console.log("Cloud progress checks passed. 101 edits under backpressure produced 2 requests. No external writes.");
