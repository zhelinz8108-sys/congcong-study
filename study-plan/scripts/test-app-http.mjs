// Run against the local production build. PostgreSQL is replaced before Next boots,
// the worker is disabled, and all upload paths belong to a fresh temporary directory.
import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { promisify } from "node:util";
import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { request as httpRequest } from "node:http";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { checkSubjectNavigation } from "./check-subject-navigation.mjs";

const root = await mkdtemp(path.join(tmpdir(), "study-http-"));
const limit = 11 * 1024 * 1024;
const storage = path.join(root, "storage");
const password = randomUUID();
const secret = randomUUID();
const stub = path.join(root, "fixture.cjs");
const id = randomUUID();
await writeFile(stub, `
globalThis.studyPlanPgPool = {
  async query(sql, args) {
    if (sql.includes("FROM study_subjects s")) {
      return { rows: [{id: "${id}", name: "测试科目", unit_count: 13, material_count: 17}] };
    }
    if (sql.startsWith("SELECT DISTINCT ON (payload->>'paper')") && sql.includes("FROM student_cloud_state")) {
      return { rows: [{ scope: "english:finals:score:v3:31:legacy", payload: { paper: 31, objective: 84, writing: 0 }, updated_at: new Date(0) }] };
    }
    if (sql.startsWith("SELECT ") && sql.includes("FROM math_thinking_v1 WHERE student_id=$1 AND track=ANY($2::text[])")) {
      return { rows: [] };
    }
    const lower = sql.replace(/\\s+/g, " ");
    if (sql.startsWith("SELECT ") && (lower.includes("FROM math_six_lower_v3 WHERE student_id=$1") || lower.includes("FROM math_six_lower_v4 WHERE student_id=$1"))) return {rows:[]};
    if (sql.startsWith("SELECT ") && lower.includes("FROM math_six_lower_v2 WHERE student_id=$1")) {
      if (args.length === 1) return {rows:[{series:"final", book:3, item:0, score:null, answered:1}]};
      if (args[1] === "final" && args[2] === 3) return {rows:[{
        answers:{"work.27":"prior-edition-draft"}, revision:1, submitted_at:null, grade:null
      }]};
      return {rows:[]};
    }
    if (sql.startsWith("SELECT ") && lower.includes("FROM math_six_lower_v1 WHERE student_id=$1")) {
      if (args.length === 1) return {rows:[{series:"final", book:2, item:0, score:82, answered:50}]};
      if (args[1] === "final" && args[2] === 2) return {rows:[{
        answers:{"work.27":"old-edition-fixture"}, revision:1, submitted_at:new Date(0),
        grade:{score:82, correct:Array.from({length:50}, (_,i) => i < 41)}
      }]};
      return {rows:[]};
    }
    throw new Error("Unexpected database query in HTTP test");
  }
};
`);
const server = spawn(process.execPath, ["--require", stub, "node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "0"], {
  stdio: ["ignore", "pipe", "pipe"],
  env: {
    PATH: process.env.PATH, NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1",
    FAMILY_ACCESS_PASSWORD: password, FAMILY_ACCESS_SECRET: secret, ALLOW_LOCAL_DATA_FALLBACK: "false",
    MAX_UPLOAD_BYTES: String(limit), STORAGE_ROOT: storage, STORAGE_PUBLIC_BASE_URL: "",
    DATABASE_URL: "postgresql://127.0.0.1:1/fixture", PGOPTIONS: "-c default_transaction_read_only=on",
  },
});
const exit = once(server, "close");
let output = "";
server.stdout.on("data", chunk => { output += chunk; });
server.stderr.on("data", chunk => { output += chunk; });
try {
  for (let attempt = 0; attempt < 200 && !output.includes("Ready") && server.exitCode === null; attempt++) await delay(100);
  const base = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
  assert.ok(base && output.includes("Ready"), "Local server failed to start");
  async function check(route, status, options = {}) {
    const response = await fetch(base + route, { signal: AbortSignal.timeout(15000), ...options });
    assert.equal(response.status, status, route + " returned " + response.status);
    return response;
  }

  assert.doesNotMatch(await (await check("/", 200)).text(), new RegExp(id));
  await check("/api/subjects", 401);
  await check("/api/upload", 401, { method: "POST" });
  for (const [body, status] of [["null", 400], ["[]", 400], ["{}", 401], ["测".repeat(6000), 413]]) {
    await check("/api/access/login", status, { method: "POST", body });
  }
  const login = await check("/api/access/login", 200, { method: "POST", body: JSON.stringify({ password }) });
  const headers = { cookie: login.headers.getSetCookie().map(v => v.split(";")[0]).join("; ") };
  const home = await (await check("/", 200, { headers })).text();
  assert.ok(home.includes('href="/subjects/' + id + '"') && home.includes("测试科目"));
  assert.doesNotMatch(await (await check("/", 200)).text(), new RegExp(id));
  await check("/api/access/profile", 200, { headers });
  await check("/api/access/logout", 403, { method: "POST", headers: { ...headers, "sec-fetch-site": "cross-site" } });
  await check("/api/progress/bookmarks", 400, { method: "PUT", headers, body: "[]" });
  await check("/api/progress/bookmarks", 413, { method: "PUT", headers, body: "测".repeat(710000) });
  await checkSubjectNavigation(base, headers);
  const lower = "/subjects/4ea6b4fe-bfd3-440f-b780-6d71c2011609/math/six-lower";
  const lowerPage = async suffix => (await check(lower + suffix, 200, {headers})).text();
  assert.match(await lowerPage("/final"), /final\/2\?edition=1"/);
  assert.doesNotMatch(await lowerPage("/practice"), /原版作答与成绩/);
  assert.doesNotMatch(await lowerPage("/final/2"), /old-edition-fixture/);
  assert.match(await lowerPage("/final/2?edition=1"), /old-edition-fixture/);
  assert.match(await lowerPage("/final/2/print?edition=1&answers=1"), /原版.*答案解析/);
  await check(lower + "/final/2/print?answers=1", 404, {headers});
  await check(lower + "/final/2?edition=4", 404, {headers});
  assert.match(await lowerPage("/final/3"), /prior-edition-draft/);
  assert.doesNotMatch(await lowerPage("/final/3?edition=3"), /prior-edition-draft/);
  await check(lower + "/final/3/print?answers=1", 404, {headers});
  for (const endpoint of ["midterm/1", "practice/5?item=2"]) {
    await check("/api/math/six-lower/" + endpoint, 400, {
      method:"PUT", headers, body:JSON.stringify({edition:3, revision:0, values:{}})
    });
  }
  const revised = await (await check(lower+"/final/7?edition=4",200,{headers})).text();
  const revisedChoices=revised.slice(revised.indexOf('<section id="part-1"'),revised.indexOf('<section id="part-2"'));
  assert.equal((revisedChoices.match(/class="exam-field answers-choice"/g)??[]).length,25);
  const previous = await (await check(lower+"/final/7?edition=2",200,{headers})).text();
  const previousChoices=previous.slice(previous.indexOf('<section id="part-1"'),previous.indexOf('<section id="part-2"'));
  assert.equal((previousChoices.match(/class="exam-field answers-choice"/g)??[]).length,12);
  const writeLower = "/api/math/six-lower/final/2";
  await check(writeLower, 401, {method: "PUT"});
  for (const edition of [undefined, 0, 4, "1", null]) {
    await check(writeLower, 400, {headers, method:"PUT", body:JSON.stringify({edition, revision:0, values:{}})});
  }
  console.log("Verified independent lower math editions and answer print access.");
  const englishDirectory = "/subjects/8bd6f79b-99f5-4e68-a961-872d60d260b1/english/final-exams";
  const directory = await (await check(englishDirectory + "?set=sprint", 200, { headers })).text();
  assert.match(directory, /<b>84 分<\/b>/);
  assert.match(directory, /<small>已交卷<\/small>/);
  const scoreDirectory = await (await check("/api/english/final-exams/scores", 200, { headers })).json();
  assert.equal(scoreDirectory.preview, "第 46 卷 · 84 分");
  assert.equal(scoreDirectory.scores[0].paper, 31);
  assert.doesNotMatch((await (await check(englishDirectory + "?set=source", 200, { headers })).text()).split("</ol>")[0], /<b>84 分<\/b>/);

  for (const method of ["POST", "PATCH"]) {
    for (const track of ["open", "reason", "geometry", "transfer", "traps"]) {
      await check("/api/math/thinking", 404, { method, headers, body: JSON.stringify({ track, item: 0, revision: 0 }) });
    }
    // A valid weekly item still reaches revision validation without creating an attempt.
    await check("/api/math/thinking", 400, { method, headers, body: JSON.stringify({ track: "day1", item: 0, revision: -1 }) });
  }
  const chinese = "/subjects/" + id + "/chinese";
  const cases = [
    ["/methods", "一句话概括主要内容"],
    ["/methods?group=writing", "围绕中心选材，安排详略"],
    ["/methods?topic=character", "用细节证明人物特点"],
    ["/methods/info-table", "读懂图表里的变化和差距"],
    ["/reading", "谁来舞龙尾"],
    ["/reading/session/read-lab-rain", "一场雨有多厚"],
  ];
  for (const [suffix, marker] of cases) {
    const path = chinese + suffix;
    const html = await (await check(path, 200, { headers })).text();
    assert.ok(html.includes(marker), path);
    if (suffix === "/reading") assert.match(html, /简答题每题 3 分/);
    if (suffix.includes("session/")) assert.doesNotMatch(html, /scoringPoints|mistakeTags|shortGrade|比较水量和水深两组数据|还原倍数时乘除颠倒/);
    for (const anonymous of [{}, { RSC: "1" }]) {
      assert.ok(!(await (await check(path, 200, { headers: anonymous })).text()).includes(marker), path);
    }
  }
  await check(chinese + "/methods/no-such-method", 404, { headers });
  const revision = { method: "POST", body: JSON.stringify({ action: "revise", passageId: "read-lab-rain", questionId: "read-lab-rain-q3", value: "试答" }) };
  await check("/api/chinese/reading/progress", 401, revision);
  await check("/api/chinese/reading/progress", 403, { ...revision, headers: { ...headers, "sec-fetch-site": "cross-site" } });
  await check("/api/chinese/reading/progress", 400, { ...revision, headers, body: JSON.stringify({ action: "override" }) });
  console.log("Verified Chinese methods, topic filters, private practice and protected reading answers.");
  const hub = "/subjects/" + id + "/english/six-knowledge";
  for (let unit = 1; unit <= 8; unit++) {
    for (const rsc of [false, true]) {
      const response = await check(hub + "/" + unit + (rsc ? "?_rsc=" : ""), 200, {
        redirect: "manual", headers: rsc ? { RSC: "1" } : {},
      });
      assert.match(response.headers.get("content-type"), rsc ? /^text\/x-component/ : /^text\/html/);
      assert.doesNotMatch(await response.text(), /data-knowledge-reader|data-speech-item=|"blocks":/);
    }
  }
  for (const bad of ["0", "9", "01", "1.0"]) {
    await check(hub + "/" + bad, 404, { headers, redirect: "manual" });
  }
  console.log("Verified private server rendering, session separation, navigation and JSON limits.");

  const vocabulary = new FormData();
  vocabulary.set("mode", "preview");
  vocabulary.set("file", new Blob(['word,meaning\n"apple","苹果"\nI,我\n']), "单词.csv");
  const preview = await check("/api/words/import", 200, { method: "POST", headers, body: vocabulary });
  assert.deepEqual((await preview.json()).preview.map(row => row.word), ["apple", "I"]);
  vocabulary.set("file", new Blob([Buffer.alloc(9 * 1024 * 1024 + 1)]), "oversize.txt");
  await check("/api/words/import", 413, { method: "POST", headers, body: vocabulary });
  vocabulary.delete("file");
  vocabulary.set("mode", "import");
  vocabulary.set("subject_id", id);
  vocabulary.set("words", JSON.stringify(Array(10001).fill({ word: "I", meaning: "我" })));
  await check("/api/words/import", 413, { method: "POST", headers, body: vocabulary });
  console.log("Verified vocabulary preview, byte limit and row limit.");

  function form(...sizes) {
    const body = new FormData();
    for (const size of sizes) body.append("file", new Blob([Buffer.alloc(size, 97)], { type: "application/pdf" }), "六上语法.pdf");
    return body;
  }
  const upload = (body, status, extra = {}) => check("/api/upload", status, { method: "POST", headers: { ...headers, ...extra }, body });
  await upload(form(5), 403, { origin: "https://example.invalid" });
  await upload(new FormData(), 400);
  await upload(form(0), 413);
  await upload(form(10, 10), 400);
  await upload(form(limit + 1), 413);
  await upload('--x\r\nContent-Disposition: form-data; name="file"; filename="truncated.txt"\r\n\r\nmissing-boundary', 400,
    { "content-type": "multipart/form-data; boundary=x" });
  const dir = path.join(storage, "study-uploads");
  assert.deepEqual(await readdir(dir), []);
  // Cut the connection while a file is on disk, before sending the closing boundary.
  const interrupted = httpRequest(base + "/api/upload", {
    method: "POST", headers: { ...headers, "content-type": "multipart/form-data; boundary=x" },
  });
  interrupted.on("error", () => {});
  interrupted.write('--x\r\nContent-Disposition: form-data; name="file"; filename="partial.txt"\r\n\r\n');
  interrupted.write(Buffer.alloc(128 * 1024));
  const pending = async () => (await readdir(dir)).some(name => name.endsWith(".part"));
  try {
    for (let i = 0; i < 100 && !(await pending()); i++) await delay(30);
    assert.ok(await pending(), "The server should stream the file before the request ends");
  } finally {
    interrupted.destroy();
  }
  for (let i = 0; i < 100 && await pending(); i++) await delay(30);
  assert.deepEqual(await readdir(dir), []);
  const result = await (await upload(form(limit), 200)).json();
  assert.equal(result.original_name, "六上语法.pdf");
  assert.equal(result.file_type, "pdf");
  assert.match(result.file_path, /^\/api\/files\/study-uploads\/[0-9a-f-]+\.pdf$/);
  assert.deepEqual(await readdir(dir), [path.basename(result.file_path)]);
  for (const route of [result.file_path, result.file_path.replace("/api/files/", "/uploads/")]) {
    await check(route, 401);
    const head = await check(route, 200, { method: "HEAD", headers });
    assert.equal(Number(head.headers.get("content-length") ?? head.headers.get("x-content-length")), limit);
    const part = await check(route, 206, { headers: { ...headers, range: "bytes=-4" } });
    assert.equal(part.headers.get("content-range"), `bytes ${limit - 4}-${limit - 1}/${limit}`);
    assert.equal(await part.text(), "aaaa");
    await check(route, 416, { headers: { ...headers, range: "bytes=" + limit + "-" } });
  }
  console.log("Verified streaming multipart, file limits, cleanup, legacy paths and private byte ranges.");
  const audio = await promisify(execFile)(process.execPath,
    ["scripts/check-toefl-temp-release.mjs", new URL(base).port],
    { env: { PATH: process.env.PATH, FAMILY_ACCESS_PASSWORD: password, FAMILY_ACCESS_SECRET: secret } },
  );
  console.log(audio.stdout.trim());
} finally {
  server.kill("SIGTERM");
  await exit;
  await rm(root, { recursive: true, force: true });
}
