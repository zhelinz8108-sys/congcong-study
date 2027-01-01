// Run after a local webpack build with the test-only question archive.
// Optional dependencies (outside the study app): playwright and @electric-sql/pglite on NODE_PATH.
// Set PLAYWRIGHT_CHROMIUM_EXECUTABLE for a system Chromium instead of Playwright's browser.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { loadHolidayTestModule } from "./holiday-math-test-utils.mjs";

const resolve = createRequire(import.meta.url);
const { chromium } = resolve("playwright");
const pglite = resolve.resolve("@electric-sql/pglite");
const home = "/subjects/8bd6f79b-99f5-4e68-a961-872d60d260b1";
const directory = home + "/english/final-exams";
const api = "/api/english/final-exams";
const password = randomUUID();
const root = await mkdtemp(path.join(tmpdir(), "english-finals-"));
const stub = path.join(root, "fixture.cjs");
const oldIds = [randomUUID(), randomUUID(), randomUUID()];
// The real scoring queries run against a new in-memory PostgreSQL database.
await writeFile(stub, `
const { PGlite } = require(${JSON.stringify(pglite)});
const db = new PGlite();
const seed = new Set(${JSON.stringify(oldIds)});
globalThis.studyPlanPgPool = {
  async query(sql, args=[]) {
    if (sql.includes("study_subjects")) return {rows:[{id:"${home.split("/").pop()}",name:"英语",unit_count:8,material_count:0}]};
    if (sql.trimStart().startsWith("CREATE TABLE") && sql.includes("student_cloud_state")) {
      await db.exec(sql);
      return {rows:[]};
    }
    if (sql.includes("INSERT INTO student_cloud_state") && seed.delete(args[1]?.split(":").pop())) {
      // Reproduce the pre-change row, which only stored an all-or-nothing score.
      const old = JSON.parse(args[2]);
      delete old.perBlank;
      if (old.paper === 41) {
        // Only the server can record verified credit pending the full response.
        old.previousObjective = old.objective;
        old.verifiedCredit = { question: 18, points: 2.25 };
        old.objective += old.verifiedCredit.points;
      }
      args[2] = JSON.stringify(old);
    }
    return db.query(sql, args);
  }
};
`);
const server = spawn(process.execPath, ["--require", stub, "node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "0"], {
  stdio: ["ignore", "pipe", "pipe"],
  env: {
    PATH: process.env.PATH, NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1",
    FAMILY_ACCESS_PASSWORD: password, FAMILY_ACCESS_SECRET: randomUUID(), ALLOW_LOCAL_DATA_FALLBACK: "false",
    DATABASE_URL: "postgresql://127.0.0.1:1/fake", STORAGE_ROOT: root, STORAGE_PUBLIC_BASE_URL: "",
    HOLIDAY_MATH_700_KEY: process.env.HOLIDAY_MATH_700_KEY ?? "",
  },
});
const closed = once(server, "close");
let output = "";
server.stdout.on("data", chunk => { output += chunk; });
server.stderr.on("data", chunk => { output += chunk; });
const errors = [];
let browser;
try {
  for (let i = 0; i < 200 && server.exitCode === null && !output.includes("Ready"); i++) await delay(100);
  const base = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
  assert.ok(base && output.includes("Ready"), "Unable to start local production fixture");
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE });
  async function fresh(width) {
    const ctx = await browser.newContext({ baseURL: base, viewport: { width, height: 830 }, hasTouch: width < 600 });
    assert.ok((await ctx.request.post("/api/access/login", { data: { password } })).ok());
    await ctx.route("**/*", async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== base) return route.abort();
      if (!url.pathname.startsWith(api + "/") || !["POST", "PUT"].includes(request.method())) return route.continue();
      // Next production validates its canonical Origin. This fixture never connects externally.
      const headers = { ...await request.allHeaders(), origin: "https://congcong-study.cn", "sec-fetch-site": "same-origin" };
      await route.fulfill({ response: await route.fetch({ headers, maxRedirects: 0 }) });
    });
    const page = await ctx.newPage();
    page.on("pageerror", e => errors.push(e.name));
    return page;
  }
  const row = (page, id) => page.locator(`ol[aria-label="模拟试卷"] a[href="${directory}/${id}"]`);
  async function fits(page) {
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "Horizontal overflow at " + page.url());
  }
  const phone = await fresh(390);
  const scores = async () => (await phone.request.get(api + "/scores")).json();
  const { profile } = await scores();
  // Legacy ID 1 is now displayed as 16. Its result must never appear on the new first paper.
  const earlier = await phone.request.put(api + "/1", { data: {
    profile, revision: 3, answers: Array(70).fill(""), rubric: ["4", "3", "2", "1"], attemptId: randomUUID(),
  } });
  assert.ok(earlier.ok());
  assert.equal((await scores()).preview, "第 16 卷 · 10 分");
  await phone.goto(directory);
  await phone.evaluate(id => {
    const key = "english:finals:2026:v3:" + id + ":31";
    const answers = Array(40).fill("");
    answers[12] = "saved";
    localStorage.setItem(key, JSON.stringify({ answers, essay: "", rubric: ["","","",""], report: null }));
  }, profile);
  await phone.reload();
  await row(phone, 31).getByText("已答 1/40").waitFor();
  const order = await phone.locator('ol[aria-label="模拟试卷"] a').evaluateAll(links =>
    links.map(a => [Number(a.href.split("/").pop()), Number(a.querySelector("span").textContent)]));
  assert.deepEqual(order, Array.from({ length: 55 }, (_, i) => [i < 15 ? i + 41 : i - 14, i + 1]));
  assert.match(await row(phone, 1).innerText(), /10 分/);
  assert.match(await row(phone, 41).innerText(), /开始答题/);
  await fits(phone);
  await phone.locator('a[href$="?set=source"]').click();
  await phone.locator('a[aria-current="page"][href$="?set=source"]').waitFor();
  assert.equal(await phone.locator('ol[aria-label="模拟试卷"] li').count(), 15);
  await row(phone, 41).click();
  await phone.locator('[data-question="40"]').waitFor();
  assert.equal(await phone.locator("[data-question]").count(), 40);
  assert.equal(await phone.locator("[data-written-key], [data-right], [data-wrong]").count(), 0);
  await fits(phone);

  // Use the explicit paper-review screen as an independent answer sheet.
  const guide = await phone.context().newPage();
  await guide.goto(directory + "/41?review=1");
  const key = await guide.locator("[data-written-key] strong").allTextContents();
  assert.equal(key.length, 40);
  await guide.close();
  const answer = async i => {
    const item = phone.locator(`[data-question="${i + 1}"]`);
    if (await item.locator("label").count()) {
      assert.match(key[i], /^[A-Z]\. /);
      await item.locator("label").nth(key[i].charCodeAt(0) - 65).click();
    } else {
      const fields = item.locator('input[type="text"]');
      const values = key[i].split(" / ")[0].split("、");
      assert.equal(await fields.count(), values.length, "Input count at question " + (i + 1));
      for (const [index, value] of values.entries()) await fields.nth(index).fill(value);
    }
  };
  await answer(0);
  await phone.getByRole("link", { name: /原题卷目录/ }).first().click();
  await row(phone, 41).getByText("已答 1/40").waitFor();
  assert.deepEqual((await scores()).scores.map(r => r.paper), [1]);
  await row(phone, 41).click();
  await phone.locator("main[data-english-paper]").getByText("已答 1/40", { exact: true }).waitFor();
  for (let i = 1; i < 40; i++) await answer(i);
  await phone.getByText("已答 40/40", { exact: true }).waitFor();
  await phone.getByRole("button", { name: "提交答卷", exact: true }).click();
  await phone.getByRole("button", { name: "确认交卷", exact: true }).click();
  await phone.locator("#result h2").waitFor();
  assert.match(await phone.locator("#result h2").innerText(), /总分 100 \/ 100/);
  assert.equal(await phone.locator('[data-question] input:enabled').count(), 0);
  assert.equal(await phone.locator('[data-question] [data-wrong="false"]').count(), 40);
  assert.equal(await phone.locator('[data-question] a').filter({ hasText: "查看原题" }).count(), 40);
  assert.equal((await scores()).preview, "第 1 卷 · 100 分");
  await fits(phone);
  await phone.reload();
  await phone.locator("#result h2").waitFor();
  assert.equal(await phone.locator('[data-question] input:enabled').count(), 0);
  await phone.goto(directory + "/31");
  await phone.locator("main[data-english-paper]").getByText("已答 1/40", { exact: true }).waitFor();
  assert.equal(await phone.locator('[data-question="13"] input').inputValue(), "saved");

  const other = await fresh(320);
  await other.goto(directory);
  await row(other, 41).getByText("100 分").waitFor();
  assert.match(await row(other, 1).innerText(), /10 分/);
  await fits(other);
  await other.getByRole("button", { name: /已交卷/ }).click();
  assert.equal(await other.locator('ol[aria-label="模拟试卷"] li').count(), 2);
  await row(other, 41).click();
  await other.getByRole("region", { name: "最近一次交卷" }).getByText(/100 \/ 100 分/).waitFor();
  await other.goto(home);
  await other.getByText("第 1 卷 · 100 分").waitFor();

  const desktop = await fresh(1366);
  await desktop.goto(directory + "?set=source");
  await row(desktop, 55).click();
  await desktop.locator('[data-question="40"]').waitFor();
  await fits(desktop);
  assert.match(await desktop.locator("main header").innerText(), /第 15 卷/);

  // An already-synced historical submission: one of four fields was wrong.
  const { assess } = await loadHolidayTestModule("src/server/english-finals/papers.ts");
  const sample = paper => assess(paper, Array(40).fill("")).marks.map(m => m.answers[0]);
  const rubric = ["0","0","0","0"];
  for (const [index, oldId] of oldIds.entries()) {
    const paper = 41 + index;
    const answers = sample(paper);
    const changed = paper === 41 ? 17 : answers.findIndex(a => a.split(" | ").length === 4);
    assert.ok(changed >= 0);
    const partial = answers.slice();
    const fields = partial[changed].split(" | ");
    assert.equal(fields.length, 4);
    if (paper === 41) {
      // Reproduce the transposed letters in the fourth blank of question 18.
      fields[3] = fields[3].replace(/^(.)(.)(.)/, "$1$3$2");
    } else fields[1] = "";
    partial[changed] = fields.join(" | ");
    const original = { profile, revision: 3, answers: answers.map((a, i) => i === changed ? "" : a), rubric, attemptId: oldId };
    const old = await phone.request.post(api + "/" + paper, { data: original });
    assert.ok(old.ok());
    const report = await old.json();
    assert.equal(report.score, 97);
    assert.ok(report.scoreSaved);
    delete report.perBlank;
    for (const m of report.marks) { delete m.blanks; delete m.awarded; }
    const before = (await scores()).scores.find(row => row.paper === paper);
    assert.equal(before.objective, paper === 41 ? 99.25 : 97);
    assert.equal(before.pendingRegrade, true);
    await other.goto(directory);
    await row(other, paper).getByText(paper === 41 ? "已补分 · 待核对" : "原分 · 待重算").waitFor();
    if (paper === 41) {
      await row(other, paper).getByText("99.25 分").waitFor();
      await row(other, paper).click();
      await other.getByText(/第 18 题已补 2.25 分/).waitFor();
      const lower = await phone.request.put(api + "/41", { data: { ...original, previousScore: 97, regrade: true } });
      assert.equal(lower.status(), 409);
      assert.deepEqual((await scores()).scores.find(row => row.paper === 41), before);
    }
    const upgrade = { ...original, answers: partial, previousScore: 97, regrade: true };
    for (const data of [{ ...upgrade, previousScore: 100 }, { ...upgrade, answers, previousScore: 100 },
      { ...upgrade, paper: 11, answers: sample(11), previousScore: 100 }]) {
      const res = await phone.request.put(api + "/" + (data.paper ?? paper), { data });
      assert.ok([400,409].includes(res.status()));
    }
    const storageKey = "english:finals:2026:v3:" + profile + ":" + paper;
    await phone.evaluate(({ storageKey, attempt }) => {
      localStorage.setItem(storageKey, JSON.stringify(attempt));
      localStorage.setItem(storageKey + ":score:" + attempt.attemptId, JSON.stringify([97, ...attempt.rubric]));
    }, { storageKey, attempt: { answers: partial, essay: "", rubric, attemptId: oldId, report } });
    let rechecks = 0;
    phone.on("request", req => { if (req.method() === "PUT" && req.url().endsWith(api + "/" + paper)) rechecks++; });
    // Even a visit away from the original paper must find the previously synced report.
    await phone.goto(directory + "/55");
    await phone.waitForFunction(k => JSON.parse(localStorage.getItem(k))?.report?.perBlank, storageKey);
    await phone.goto(home);
    await phone.getByText(`第 ${paper - 40} 卷 · 99.25 分`).waitFor();
    const revised = (await scores()).scores.find(row => row.paper === paper);
    assert.deepEqual(revised, { paper, objective: 99.25, writing: 0, attemptId: oldId, submittedAt: before.submittedAt });
    await phone.goto(directory);
    await row(phone, paper).getByText("99.25 分").waitFor();
    await row(phone, paper).click();
    await phone.locator("#result h2").filter({ hasText: "99.25" }).waitFor();
    assert.match(await phone.locator("#result").innerText(), /14.25\/15/);
    const item = phone.locator(`[data-question="${changed + 1}"]`);
    assert.match(await item.innerText(), /答对 3\/4 空 · 2.25\/3 分/);
    assert.equal(await item.locator("[data-correct=true]").count(), 3);
    assert.equal(await item.locator("[data-correct=false]").count(), 1);
    assert.equal(await item.locator("input:enabled").count(), 0);
    assert.deepEqual(await item.locator("input").evaluateAll(inputs => inputs.map(e => e.value)), fields);
    assert.equal(rechecks, 1);
    if (paper === 41) assert.equal(await item.locator("input").nth(3).evaluate(input => input.parentElement.dataset.correct), "false");
    await fits(phone);
    await other.goto(directory);
    await row(other, paper).getByText("99.25 分").waitFor();
    assert.doesNotMatch(await row(other, paper).innerText(), /待重算|待核对/);
    await fits(other);
    assert.ok((await phone.request.put(api + "/" + paper, { data: upgrade })).ok());
    assert.equal((await phone.request.put(api + "/" + paper, { data: { ...upgrade, answers: original.answers } })).status(), 409);
    assert.deepEqual((await scores()).scores.find(row => row.paper === paper), revised);
  }

  // A new submission gets partial credit on its first POST. A draft stays local.
  const freshAnswers = sample(45);
  const q = freshAnswers.findIndex(a => a.split(" | ").length === 4);
  await phone.evaluate(({ profile, freshAnswers, rubric }) => {
    localStorage.setItem("english:finals:2026:v3:" + profile + ":45",
      JSON.stringify({ answers: freshAnswers, essay: "", rubric, report: null }));
  }, { profile, freshAnswers, rubric });
  await phone.goto(directory + "/45");
  await phone.getByText("已答 40/40", { exact: true }).waitFor();
  await phone.locator(`#gap-${q + 1}-3`).fill("incorrect");
  assert.equal(await phone.locator("[data-correct]").count(), 0);
  assert.ok(!(await scores()).scores.some(r => r.paper === 45));
  await phone.getByRole("button", { name: "提交答卷", exact: true }).click();
  await phone.getByRole("button", { name: "确认交卷", exact: true }).click();
  await phone.locator("#result h2").filter({ hasText: "99.25" }).waitFor();
  assert.equal((await scores()).preview, "第 5 卷 · 99.25 分");
  await fits(phone);
  console.log("Checked old synced and new split-credit scores, timestamps, individual blanks, locking, cross-device results and retry protection.");
  assert.deepEqual(errors, []);
  console.log("Verified all 55 labels, legacy draft and score, original paper, lock, explanations and synchronized results in isolated Chromium at 390, 320 and 1366px.");
} finally {
  await browser?.close();
  server.kill();
  await closed;
  await rm(root, { recursive: true, force: true });
}
