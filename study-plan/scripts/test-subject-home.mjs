import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";

const fromProject = createRequire(import.meta.url);

// Exercise the actual page modules without a Next server or database.
function load(name, dependencies = {}, fetch) {
  const path = new URL("../src/app/subjects/[id]/_home/" + name, import.meta.url);
  const { outputText } = ts.transpileModule(readFileSync(path, "utf8"), {
    fileName: name,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
    },
  });
  const exports = {};
  const resolve = key => dependencies[key] ?? fromProject(key);
  new Function("exports", "require", "fetch", outputText)(exports, resolve, fetch);
  return exports;
}

function fixtures(...responses) {
  const calls = [];
  const api = load("subject-data.ts", {}, async (url, init) => {
    calls.push({ url, ...init });
    const next = responses.shift();
    assert.ok(next, "unexpected request to " + url);
    return next instanceof Response ? next : Response.json(next);
  });
  const library = load("library-data.ts", { "./subject-data": api });
  return { ...api, ...library, calls };
}

test("curriculum subjects only load metadata", async () => {
  for (const [name, kind] of [["数学", "math"], ["语文", "chinese"], ["英语", "english"]]) {
    const { loadSubjectHome, calls } = fixtures({ name });
    const { signal } = new AbortController();
    assert.equal((await loadSubjectHome("subject", signal)).kind, kind);
    assert.deepEqual(calls, [{ url: "/api/subjects/subject?meta=1", signal }]);
  }
});

test("only custom subjects fetch full details and forward cancellation", async () => {
  const units = [{ id: "a" }];
  const subject = { name: "自然" };
  const { loadSubjectHome, calls } = fixtures(subject, { units });
  const { signal } = new AbortController();
  assert.deepEqual(await loadSubjectHome("x/y", signal), { kind: "library", subject, units });
  assert.deepEqual(calls, [
    { url: "/api/subjects/x%2Fy?meta=1", signal },
    { url: "/api/subjects/x%2Fy", signal },
  ]);

  const cancelled = fixtures(subject);
  const controller = new AbortController();
  const pending = cancelled.loadSubjectHome("x", controller.signal);
  controller.abort();
  await assert.rejects(pending, { name: "AbortError" });
  assert.equal(cancelled.calls.length, 1);

  const broken = fixtures(subject, { error: "missing" });
  await assert.rejects(broken.loadSubjectHome("x", signal), /单元列表/);
});

test("grouping preserves mixed sections, ungrouped units and order", () => {
  const { groupUnits } = fixtures();
  const a = { id: "1", group_name: "六上｜第一单元" };
  const b = { id: "2", group_name: "" };
  const c = { id: "3", group_name: "精选" };
  const d = { ...a, id: "4" };
  assert.deepEqual(groupUnits([a, b, c, d]), [
    { title: "六上", groups: [{ name: a.group_name, label: "第一单元", items: [a, d] }] },
    { title: "", groups: [
      { name: "未分组", label: "", items: [b] },
      { name: "精选", label: "精选", items: [c] },
    ] },
  ]);
});

test("persist only confirmed uploads and never infer successful deletion", async () => {
  const file = new File(["abc"], "词组.mp3");
  const meta = { file_path: "/abc.mp3", file_type: "audio" };
  const { calls, uploadMaterial } = fixtures(meta, { id: "m" });
  assert.deepEqual(await uploadMaterial("u", file), { id: "m" });
  assert.equal(calls[0].url, "/api/upload");
  assert.equal(calls[0].body.get("file").name, file.name);
  assert.equal(calls[1].url, "/api/materials");
  assert.deepEqual(JSON.parse(calls[1].body), { ...meta, unit_id: "u", name: "词组", file_size: 3 });
  for (const response of [{}, new Response(null, { status: 413 })]) {
    const failed = fixtures(response);
    await assert.rejects(failed.uploadMaterial("u", file));
    assert.equal(failed.calls.length, 1);
  }
  const deletion = fixtures({ deleted: false }, new Response(null, { status: 500 }), { deleted: true });
  await assert.rejects(deletion.removeItem("materials", "m"));
  await assert.rejects(deletion.removeItem("units", "u"));
  await deletion.removeItem("units", "u");
});

test("English links to the unified exam and score directory directly after vocabulary", () => {
  const link = ({ href, children }) => createElement("a", { href }, children);
  const dependencies = {
    "next/link": link,
    "./english-home.module.css": {},
    "../english/final-exams/progress": { scoreChanged: "english-final-score-synced", useDirectoryRecords: () => ({}) },
    "@/lib/english-finals": load("../../../../lib/english-finals.ts"),
    "@/lib/english-knowledge-guide": load("../../../../lib/english-knowledge-guide.ts"),
    "@/lib/english-unit-selection": load("../../../../lib/english-unit-selection.ts"),
    "next/image": ({ src, alt }) => createElement("img", { src, alt }),
    "@/components/grade-six-review": { GradeSixReview: link },
    "@/components/annual-knowledge-link": {
      AnnualKnowledgeLink: ({ subjectId, subject }) => link({ href: `/subjects/${subjectId}/${subject}/annual-knowledge` }),
    },
    "@/lib/chinese-curriculum": { countChineseTopics: () => 1 },
  };
  dependencies["./english-unit-card"] = load("english-unit-card.tsx", dependencies);
  const { EnglishLinks, MathLinks } = load("study-links.tsx", dependencies);
  const { default: ChineseLinks } = load("chinese-links.tsx", dependencies);
  function links(Component, expected) {
    const html = renderToStaticMarkup(createElement(Component, { id: "x", subject: { color: "red" } }));
    const paths = [...html.matchAll(/<a href="\/subjects\/x\/([^"]+)"/g)].map(match => match[1]);
    assert.deepEqual(paths, expected);
    return html;
  }
  const english = links(EnglishLinks, [
    "vocab", "english/final-exams",
    "english/focus", "english/term-review", "english/six-knowledge/1", "english/extension-practice/unit-1",
    "english/term-review/1", "english/six-knowledge", "english/six-grammar", "english/six",
  ]);
  assert.match(english, /<a href="\/subjects\/x\/vocab">[^]*?reading-bird\.svg[^]*?<strong>单词学习<\/strong>/);
  const finals = english.match(/<section aria-labelledby="english-finals-title">([^]*?)<\/section>/)?.[1];
  assert.ok(finals?.includes('<h2 id="english-finals-title">期末模拟卷</h2>'));
  assert.match(finals, /href="[^"]*final-exams">我的试卷与成绩/);
  assert.equal((finals.match(/<a href=/g) ?? []).length, 1);
  assert.match(finals, /共 55 套/);
  assert.ok(english.includes('/english-term/reading.webp'));
  assert.match(english, /english-knowledge\/1\.webp/);
  assert.equal((english.match(/aria-pressed=/g) ?? []).length, 8);
  assert.equal((english.match(/aria-pressed="true"/g) ?? []).length, 1);
  assert.doesNotMatch(english, /150 题|知识点图解|语法大全|六下|六年级下册|six-b\//);
  const upper = links(MathLinks, ["math/atlas", "math/problem-bank", "math/extension-bank", "math/final-exams", "math/week"]);
  assert.doesNotMatch(upper, /六下|六年级下册|期中模拟|six-lower/);
  const chinese = links(ChineseLinks, [
    "chinese/term-review", "chinese/methods", "chinese/methods?group=story", "chinese/reading",
    "chinese/methods?group=writing", "chinese", "chinese/annual-knowledge", "chinese/six",
  ]);
  assert.match(chinese, /chinese-term\/cover\.webp/);
});

test("Math keeps the two terms on distinct URLs with a single active term and isolated content", async () => {
  const link = ({ href, children, ...props }) => createElement("a", { href, "aria-current": props["aria-current"] }, children);
  const frame = load("subject-frame.tsx", { "next/link": link });
  const upper = renderToStaticMarkup(createElement(frame.SubjectFrame, { id: "x", name: "数学", term: "upper" }));
  const lowerPage = load("../math/six-lower/page.tsx", {
    "next/link": link,
    "../../_home/subject-frame": frame,
    "./access": { access: async () => ({ root: "/subjects/x/math/six-lower", student: "student" }) },
    "@/lib/six-lower": load("../../../../lib/six-lower.ts"),
    "@/server/six-lower/records": { listRecords: async () => [
      { series: "midterm", score: 0 }, { series: "final", score: null }, { series: "practice", score: 2 },
    ] },
  });
  const lower = renderToStaticMarkup(await lowerPage.default({ params: Promise.resolve({ id: "x" }) }));
  for (const [html, active] of [[upper, "/subjects/x"], [lower, "/subjects/x/math/six-lower"]]) {
    const nav = html.match(/<nav aria-label="数学学期"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(nav?.includes("六年级上册") && nav.includes("六年级下册"));
    assert.equal((nav.match(/aria-current="page"/g) ?? []).length, 1);
    assert.ok(nav.includes('href="' + active + '" aria-current="page"'));
    assert.equal((nav.match(/<a /g) ?? []).length, 2);
  }
  const content = lower.split("</nav>")[1];
  assert.deepEqual([...content.matchAll(/href="([^"]+)"/g)].map(m => m[1]),
    ["review", "practice", "midterm", "final"].map(path => "/subjects/x/math/six-lower/" + path));
  assert.doesNotMatch(content, /六上|六年级上册|七天数学专项训练/);
  assert.match(content, /已完成 1 \/ 700 题.*已完成 1 \/ 20 套.*已完成 0 \/ 20 套/);
  for (const name of ["英语", "语文"]) {
    assert.doesNotMatch(renderToStaticMarkup(createElement(frame.SubjectFrame, { id: "x", name })), /数学学期/);
  }
});

test("English uses the math term switch with only one active term and no mixed directory", async () => {
  const link = ({ href, children, ...props }) => createElement("a", { href, "aria-current": props["aria-current"] }, children);
  const frame = load("subject-frame.tsx", { "next/link": link });
  const upper = renderToStaticMarkup(createElement(frame.SubjectFrame, { id: "x", name: "英语", term: "upper" }));
  const lowerPage = load("../english/six-b/page.tsx", {
    "../../_home/subject-frame": frame,
    "@/server/family-session": { getFamilySession: async () => ({ access: { allowed: true } }) },
    "@/server/english-six-b/course": { directory: [], catalogue: [] },
    "./directory": () => createElement("main", null, "六下英语"),
  });
  const lower = renderToStaticMarkup(await lowerPage.default({ params: Promise.resolve({ id: "x" }) }));
  for (const [html, active] of [[upper, "/subjects/x"], [lower, "/subjects/x/english/six-b"]]) {
    const nav = html.match(/<nav aria-label="英语学期"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(nav?.includes("六年级上册") && nav.includes("六年级下册"));
    assert.equal((nav.match(/aria-current="page"/g) ?? []).length, 1);
    assert.ok(nav.includes('href="' + active + '" aria-current="page"'));
    assert.equal((nav.match(/<a /g) ?? []).length, 2);
    assert.doesNotMatch(html, /数学学期|math\/six-lower/);
  }
});

test("English unit choice is scoped to the subject and robust to blocked session storage", () => {
  const entries = new Map();
  const sessionStorage = {
    setItem: (key, value) => entries.set(key, value), getItem: key => entries.get(key),
  };
  const { selectedEnglishUnit, rememberEnglishUnit } = load("../../../../lib/english-unit-selection.ts");
  globalThis.window = { sessionStorage };
  try {
    for (let n = 1; n <= 8; n++) {
      rememberEnglishUnit("x", n);
      assert.equal(selectedEnglishUnit("x"), n);
      assert.equal(selectedEnglishUnit("other"), 1);
    }
    for (const n of [0, 1.5, 9, NaN]) rememberEnglishUnit("x", n);
    assert.equal(selectedEnglishUnit("x"), 8);
    entries.set([...entries.keys()][0], "07");
    assert.equal(selectedEnglishUnit("x"), 1);
    globalThis.window = { get sessionStorage() { throw new Error("blocked"); } };
    rememberEnglishUnit("x", 7);
    assert.equal(selectedEnglishUnit("x"), 1);
  } finally {
    delete globalThis.window;
  }
});

test("mixed library renders ungrouped items alongside collapsed sections", () => {
  const { groupUnits } = fixtures();
  const { useWordPlayback } = load("use-word-playback.ts");
  const { UnitWords } = load("unit-words.tsx");
  const api = load("subject-data.ts");
  const { AddUnit } = load("add-unit.tsx", { "./subject-data": api });
  const { UnitCard } = load("unit-card.tsx", {
    "./subject-data": api, "./library-data": {}, "./unit-words": { UnitWords },
  });
  const { default: UnitLibrary } = load("unit-library.tsx", {
    "./library-data": { groupUnits }, "./use-word-playback": { useWordPlayback },
    "./unit-card": { UnitCard }, "./add-unit": { AddUnit },
  });
  const html = renderToStaticMarkup(createElement(UnitLibrary, {
    subjectId: "s", color: "purple",
    initialUnits: [
      { id: "book", name: "隐藏的单元", group_name: "六上｜第二单元" },
      {
        id: "visible", name: "自由学习",
        materials: [{ id: "m", name: "原声", file_type: "audio", file_path: "/abc.mp3" }],
        words: [{ id: "w", word: "cat", meaning: "猫", audio_start: 0 }],
      },
    ],
  }));
  assert.doesNotMatch(html, /隐藏的单元/);
  assert.match(html, /自由学习/);
  assert.match(html, /猫/);
  assert.match(html, /播放单词录音/);
  assert.match(html, /preload="none"/);
});
