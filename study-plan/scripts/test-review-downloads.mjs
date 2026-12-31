// Isolated route checks: synthetic encrypted files, no learner data, disk writes or network.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import AdmZip from "adm-zip";
import ts from "typescript";

const secret = "ab".repeat(32);
function load(file, dependencies = {}) {
  const source = readFileSync("src/" + file + ".ts", "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true,
  } });
  const exports = {};
  const local = name => {
    if (name === "server-only") return {};
    if (Object.hasOwn(dependencies, name)) return dependencies[name];
    throw new Error("Unexpected dependency: " + name);
  };
  new Function("exports", "require", "process", outputText)(exports, local,
    { env: { HOLIDAY_MATH_700_KEY: secret }, cwd: () => "/synthetic" });
  return exports;
}

const cacheModule = load("server/review-file-cache");
const cache = new cacheModule.ReviewFileCache(6, 60_000);
let calls = 0;
const item = async () => {
  calls++;
  return { length: 3, parts: [Buffer.from("abc")] };
};
const concurrent = await Promise.all(Array.from({ length: 20 }, () => cache.read("a", item)));
assert.ok(concurrent.every(value => value === concurrent[0]));
assert.equal(calls, 1);
await cache.read("b", item);
await cache.read("a", item);
await cache.read("c", item);
assert.equal(await cache.read("a", item), concurrent[0]);
await cache.read("b", item);
assert.equal(calls, 4, "least recently used bytes are evicted");
const tiny = new cacheModule.ReviewFileCache(2, 60_000);
assert.notEqual(await tiny.read("a", item), await tiny.read("a", item));
const expiring = new cacheModule.ReviewFileCache(6, 5);
const snapshot = await expiring.read("a", item);
await delay(30);
assert.notEqual(await expiring.read("a", item), snapshot);

const crypto = await import("node:crypto");
const envelope = load("server/english-six-knowledge-envelope", { "node:crypto": crypto });
const key = envelope.englishSixKnowledgePublicKey(secret);
const assets = [];
const packages = new Map();
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
function add(id, parts, publicName = true) {
  const asset = { id, filename: "测试.pdf", type: "application/pdf", parts: parts.length,
    sha256: digest(Buffer.concat(parts)) };
  if (publicName) assets.push(asset);
  parts.forEach((part, index) => {
    const name = id + (index ? "-" + (index + 1) : "") + ".encrypted.json";
    packages.set(name, JSON.stringify(envelope.encryptEnglishSixKnowledge(part.toString("base64"), key)));
  });
  return asset;
}
const chunks = [Buffer.alloc(150_000, "a"), Buffer.from("XYZ"), Buffer.alloc(20, "z")];
const file = add("guide", chunks);
const zip = new AdmZip();
zip.addFile("学生卷/第01卷-学生卷.pdf", Buffer.from("%PDF-student"));
zip.addFile("答案解析/第01卷-答案解析.pdf", Buffer.from("%PDF-answer"));
zip.addFile("学生卷/第07卷-学生卷.pdf", Buffer.from("%PDF-old-seven"));
zip.addFile("答案解析/第07卷-答案解析.pdf", Buffer.from("%PDF-old-solution"));
add("math-final-pack", [zip.toBuffer()]);
const seventh = {
  student:add("math-choice-paper-7-student",[Buffer.from("%PDF-current-seven")],false),
  answers:add("math-choice-paper-7-answers",[Buffer.from("%PDF-current-solution")],false),
};
let reads = 0, extracts = 0, parses = 0;
function Archive(bytes) {
  parses++;
  const archive = new AdmZip(bytes);
  this.getEntry = name => {
    const entry = archive.getEntry(name);
    return { header: entry.header, getData() { extracts++; return entry.getData(); } };
  };
}
const reviews = load("server/grade-six-reviews", {
  "node:crypto": crypto, "node:path": path, "node:zlib": await import("node:zlib"),
  "node:fs/promises": { readFile: async file => { reads++; return packages.get(path.basename(file)); } },
  "adm-zip": Archive, "./english-six-knowledge-envelope": envelope, "./review-file-cache": cacheModule,
  "@/lib/math-final-exams": load("lib/math-final-exams"), "@/data/math-atlas-index.json": [],
  "@/data/grade-six-reviews.json": assets, "@/data/math-final-choice-print.json":{assets:[],papers:[{number:7,files:seventh}]},
});
const handler = load("app/api/grade-six-reviews/[asset]/route", {
  "node:path": path,
  "@/lib/family-access": {
    FAMILY_ACCESS_COOKIE: "access", STUDENT_PROFILE_COOKIE: "profile",
    verifyFamilyAccessToken: value => ({ allowed: value === "valid" }),
    parseStudentProfileCookie: id => ({ id }),
  },
  "@/server/math-final-exams": {
    examSummary: async (student,_a,_b,edition) => ({student,edition}), mayDownloadExam: (_, {student,edition}) => student === "complete" || student==="old-only" && edition===4,
  },
  "@/server/grade-six-reviews": reviews,
  "@/server/byte-response": load("server/byte-response"),
});

function serve(asset, { method = "GET", range, profile = "draft", access = "valid", download = false, prior = false } = {}) {
  return handler[method]({
    method, cookies: { get: name => ({ value: name === "access" ? access : profile }) },
    headers: new Headers(range ? { range } : {}),
    nextUrl: new URL("https://example.invalid/?" + (download ? "download=1&" : "") + (prior ? "edition=4" : "")),
  }, { params: Promise.resolve({ asset }) });
}
assert.equal((await serve("guide", { access: "" })).status, 401);
assert.equal((await serve("math-final-answers-1", { method: "HEAD" })).status, 403);
for (const n of [11, 20, 30, 31, 40]) {
  assert.equal((await serve("math-final-answers-" + n)).status, 403);
}
assert.equal((await serve("math-final-student-53")).status, 404);
assert.equal((await serve("missing")).status, 404);
assert.equal(reads, 0);

const [head, ranged, full] = await Promise.all([
  serve("guide", { method: "HEAD" }),
  serve("guide", { range: "bytes=149999-150003", download: true }),
  serve("guide"),
]);
assert.equal(reads, 3, "three requests share one decryption of three parts");
assert.equal(head.body, null);
assert.equal(head.headers.get("content-length"), "150023");
assert.equal(ranged.status, 206);
assert.equal(ranged.headers.get("content-length"), "5");
assert.equal(ranged.headers.get("content-range"), "bytes 149999-150003/150023");
assert.match(ranged.headers.get("content-disposition"), /^attachment;.*%E6%B5%8B/);
assert.equal(await ranged.text(), "aXYZz");
assert.equal(full.status, 200);
assert.match(full.headers.get("content-disposition"), /^inline;/);
const received = [];
for await (const chunk of full.body) {
  assert.ok(chunk.length <= 65536);
  received.push(chunk);
}
assert.equal(digest(Buffer.concat(received)), file.sha256);
received[0][0] = 0;
assert.equal(await (await serve("guide", { range: "bytes=0-0" })).text(), "a");
assert.equal(await (await serve("guide", { range: "bytes=-4" })).text(), "zzzz");
await assert.rejects(reviews.readReviewFile({ ...file, sha256: "0".repeat(64) }), /published edition/);
await assert.rejects(reviews.readReviewFile({ ...file, parts: 1 }), /published edition/);
assert.equal(digest(await reviews.readReviewFile(file)), file.sha256);

add("recover", [Buffer.from("first"), Buffer.from("tail")]);
const last = packages.get("recover-2.encrypted.json");
packages.set("recover-2.encrypted.json", packages.get("guide-2.encrypted.json"));
await assert.rejects(serve("recover", { range: "bytes=0-0" }), /published edition/);
packages.set("recover-2.encrypted.json", last);
assert.equal(await (await serve("recover")).text(), "firsttail");

const exam = "math-final-student-1";
const meta = await serve(exam, { method: "HEAD" });
assert.equal(meta.headers.get("content-length"), "12");
const bad = await serve(exam, { range: "bytes=12-" });
assert.equal(bad.status, 416);
assert.equal(bad.headers.get("content-range"), "bytes */12");
assert.equal(extracts, 0);
assert.equal(await (await serve(exam, { range: "bytes=0-4" })).text(), "%PDF-");
const answer = await serve("math-final-answers-1", { profile: "complete" });
assert.equal(answer.headers.get("cache-control"), "private, no-store");
assert.equal(await answer.text(), "%PDF-answer");
assert.equal((await serve("math-final-answers-1")).status, 403);
assert.equal(extracts, 2);
assert.equal(parses, 1);
console.log("Review downloads passed: bounded cache, 20 concurrent reads, verified multipart ranges, ZIP metadata, per-request access.");

assert.equal(await (await serve("math-final-student-7")).text(),"%PDF-current-seven");
assert.equal(await (await serve("math-final-student-7",{prior:true})).text(),"%PDF-old-seven");
assert.equal((await serve("math-final-answers-7",{profile:"old-only"})).status,403);
assert.equal(await (await serve("math-final-answers-7",{profile:"old-only",prior:true})).text(),"%PDF-old-solution");
assert.equal(await (await serve("math-final-answers-7",{profile:"complete"})).text(),"%PDF-current-solution");
assert.equal((await serve("math-choice-paper-7-answers")).status,404);

// English source papers have independent, stable download IDs. Check the real
// cookie gate and verified archive with all 17 entries, including partial GETs.
const booklets = new AdmZip();
const names = ["source-student", "source-answers", ...Array.from({ length: 15 }, (_, i) => String(i + 41))];
for (const name of names) booklets.addFile(`written-${name}.pdf`, Buffer.from("%PDF-" + name));
const print = add("english-source-print", [booklets.toBuffer()], false);
const byteResponse = load("server/byte-response");
const media = load("server/media-response", {
  "node:fs": await import("node:fs"), "node:fs/promises": await import("node:fs/promises"),
  "node:stream": await import("node:stream"), "./byte-response": byteResponse,
  "@/lib/family-access": { FAMILY_ACCESS_COOKIE: "access", verifyFamilyAccessToken: value => ({ allowed: value === "valid" }) },
});
const english = load("app/api/english/final-exams/media/[asset]/route", {
  "node:path": path, "adm-zip": Archive, "@/data/english-source-print.json": print,
  "@/lib/english-finals": load("lib/english-finals"), "@/server/media-response": media,
  "@/server/byte-response": byteResponse, "@/server/grade-six-reviews": reviews,
  "@/server/review-file-cache": cacheModule,
});
function pdf(id, { method = "GET", access = "valid", range } = {}) {
  return english[method]({
    method, headers: new Headers(range ? { range } : {}),
    cookies: { get: () => ({ value: access }) },
  }, { params: Promise.resolve({ asset: "written-" + id + ".pdf" }) });
}
const readsBefore = reads;
assert.equal((await pdf("41", { access: "" })).status, 401);
assert.equal((await pdf("source-answers", { access: "", method: "HEAD" })).status, 401);
for (const id of ["56", "041", "source-41", "../41", "source-answers-2"]) assert.equal((await pdf(id)).status, 404);
assert.equal(reads, readsBefore);
for (const id of names) {
  const before = extracts;
  const response = await pdf(id, { method: "HEAD" });
  assert.equal(response.status, 200);
  assert.equal(response.body, null);
  assert.equal(response.headers.get("content-type"), "application/pdf");
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  const label = id.startsWith("source-") ? id.slice(7) : String(Number(id) - 40).padStart(2, "0");
  assert.equal(response.headers.get("content-disposition"), `attachment; filename="english-finals-source-${label}.pdf"`);
  assert.equal((await pdf(id, { range: "bytes=9000-" })).status, 416);
  assert.equal(extracts, before, "HEAD and invalid ranges never inflate a PDF");
  const slice = await pdf(id, { range: "bytes=0-4" });
  assert.equal(slice.status, 206);
  assert.equal(await slice.text(), "%PDF-");
  assert.equal(await (await pdf(id)).text(), "%PDF-" + id);
}
assert.equal(reads - readsBefore, 1);
assert.equal((await pdf("source-answers", { access: "" })).status, 401);
console.log("English source finals: all 17 PDFs passed auth, names, ranges and archive checks.");
