// Exercise the real route handlers and file descriptors with temporary fixtures.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as fs from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import ts from "typescript";

const root = await fs.mkdtemp(path.join(tmpdir(), "study-media-"));
const nativeRequire = createRequire(import.meta.url);
const handles = [];
let streams = 0;
async function trackedOpen(filename, flags) {
  assert.ok(filename.startsWith(root + path.sep));
  const handle = await fs.open(filename, flags);
  handles.push(handle);
  const create = handle.createReadStream.bind(handle);
  handle.createReadStream = options => {
    streams++;
    return create(options);
  };
  return handle;
}

function load(file, imports = {}) {
  const source = readFileSync("src/" + file + ".ts", "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true,
  } });
  const exports = {};
  new Function("exports", "require", "process", outputText)(exports, name => {
    if (name === "server-only") return {};
    if (Object.hasOwn(imports, name)) return imports[name];
    if (name.startsWith("node:")) return nativeRequire(name);
    throw new Error("Unexpected dependency " + name);
  }, { cwd: () => root, env: { STORAGE_ROOT: root } });
  return exports;
}
const bytes = load("server/byte-response");
const http = load("server/media-response", {
  "node:fs/promises": { open: trackedOpen },
  "@/lib/family-access": { FAMILY_ACCESS_COOKIE: "key", verifyFamilyAccessToken: token => ({ allowed: token === "ok" }) },
  "./byte-response": bytes,
});
const audio = path.join(root, "content/toefl-temp/audio");
const fixture = path.join(audio, "test.mp3");
const asset = id => id === "none" ? null : {
  file: id === "missing" ? path.join(root, "missing") : fixture,
  type: "audio/mp4", filename: "song.m4a", extension: id === "download" ? ".docx" : ".mp3",
};
const routes = {
  six: load("app/api/english/six/media/[asset]/route", {
    "@/server/media-response": http, "@/server/english-six": { englishSixAsset: asset },
  }),
  toefl: load("app/api/english/toefl/media/[asset]/route", {
    "@/server/media-response": http, "@/server/toefl-listening": { toeflAsset: asset },
  }),
  temp: load("app/api/english/toefl-temp/media/[asset]/route", {
    "@/server/media-response": http, "@/data/toefl-temp-audio.json": {
      clips: [{ id: "clip", filename: "test.mp3" }, { id: "missing", filename: "missing.mp3" }],
    },
  }),
  file: load("app/api/files/[bucket]/[filename]/route", {
    "@/server/media-response": http, "@/lib/storage": load("lib/storage"),
  }),
};
function get(route, { method = "GET", id = "clip", filename = "old.file_01-WAV.wav", range, key = "ok", signal } = {}) {
  return routes[route][method]({
    method, signal, headers: new Headers(range ? { Range: range } : {}),
    cookies: { get: () => ({ value: key }) },
    nextUrl: new URL("https://example.invalid/?download=1"),
  }, { params: Promise.resolve({ asset: id, bucket: "study-uploads", filename }) });
}
async function assertClosed() {
  for (let i = 0; i < 30 && handles.some(file => file.fd !== -1); i++) await delay(10);
  assert.ok(handles.every(file => file.fd === -1), "every opened file must close");
}

try {
  const uploads = path.join(root, "study-uploads");
  await fs.mkdir(audio, { recursive: true });
  await fs.mkdir(uploads);
  await fs.writeFile(fixture, "0123456789");
  await fs.writeFile(path.join(uploads, "old.file_01-WAV.wav"), "0123456789");
  await fs.writeFile(path.join(uploads, "picture.SVG"), "<svg/>");
  await fs.writeFile(path.join(uploads, "empty.mp3"), "");
  await fs.writeFile(path.join(uploads, "large.mp4"), Buffer.alloc(2 ** 20));

  for (const route of Object.keys(routes)) {
    const count = handles.length;
    assert.equal((await get(route, { key: "" })).status, 401);
    assert.equal((await get(route, { method: "HEAD", key: "" })).status, 401);
    assert.equal(handles.length, count, "access checked before opening a file");
    const missing = await get(route, { id: "none", filename: "missing.mp3" });
    assert.equal(missing.status, 404);
    if (route !== "file") assert.equal((await get(route, { id: "missing" })).status, 503);
    const before = streams;
    const head = await get(route, { method: "HEAD", range: "bytes=1-3" });
    assert.equal(head.status, 206);
    assert.equal(head.body, null);
    assert.equal(head.headers.get("content-length"), "3");
    assert.equal(head.headers.get("content-range"), "bytes 1-3/10");
    for (const range of ["bytes=-", "bytes=-0", "bytes=10-", "bytes=6-5", "bytes=1-2,4-6", "items=0-2"]) {
      const bad = await get(route, { range });
      assert.equal(bad.status, 416);
      assert.equal(bad.headers.get("content-range"), "bytes */10");
      assert.equal(bad.body, null);
    }
    assert.equal(streams, before, "metadata-only responses never start a stream");
    const full = await get(route);
    assert.equal(full.status, 200);
    assert.equal(full.headers.get("vary"), "Cookie");
    assert.equal(full.headers.get("x-content-type-options"), "nosniff");
    assert.equal(full.headers.get("content-length"), "10");
    if (route === "toefl") assert.equal(full.headers.get("content-disposition"), 'attachment; filename="toefl-6-6-song.m4a"');
    if (route === "file") {
      assert.equal(full.headers.get("cache-control"), "private, no-store");
      assert.equal(full.headers.get("content-type"), "audio/wav");
      assert.ok(full.headers.has("last-modified"));
    }
    assert.equal(await full.text(), "0123456789");
    for (const [range, expected] of [["bytes=1-3", "123"], ["bytes=-2", "89"], ["bytes=7-", "789"], ["bytes=8-42", "89"]]) {
      const part = await get(route, { range });
      assert.equal(part.status, 206);
      assert.equal(await part.text(), expected);
    }
    await assertClosed();
  }
  const doc = await get("six", { method: "HEAD", id: "download" });
  assert.equal(doc.headers.get("content-disposition"), 'attachment; filename="resource.docx"');
  const svg = await get("file", { filename: "picture.SVG" });
  assert.match(svg.headers.get("content-security-policy"), /^sandbox; default-src 'none'/);
  assert.equal(await svg.text(), "<svg/>");
  const empty = await get("file", { filename: "empty.mp3" });
  assert.equal(empty.status, 200);
  assert.equal(empty.headers.get("content-length"), "0");
  assert.equal(await empty.text(), "");
  assert.equal((await get("file", { filename: "empty.mp3", range: "bytes=0-" })).status, 416);
  const reader = (await get("file", { filename: "large.mp4" })).body.getReader();
  assert.ok((await reader.read()).value.byteLength <= 65536);
  await reader.cancel();
  await assertClosed();
  const controller = new AbortController();
  const interrupted = await get("file", { filename: "large.mp4", signal: controller.signal });
  controller.abort();
  await assert.rejects(interrupted.arrayBuffer());
  await assertClosed();
  console.log("Four private media routes passed: 200/206/401/404/416/503, range/HEAD, SVG policy, cancellation and closed descriptors.");
} finally {
  await Promise.all(handles.map(file => file.close()));
  await fs.rm(root, { recursive: true, force: true });
}
