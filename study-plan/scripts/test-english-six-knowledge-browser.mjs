import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { appRoot, loadHolidayTestModule } from "./holiday-math-test-utils.mjs";

const argument = name => process.argv.find(value => value.startsWith(`--${name}=`))?.slice(name.length + 3);
const widths = (argument("widths") ?? "1280,768,390,320").split(",").map(Number);
assert.ok(widths.length > 0 && new Set(widths).size === widths.length && widths.every(width => [1280, 768, 390, 320].includes(width)), "Select distinct reviewed viewports");
const origin = argument("origin") ?? process.env.ENGLISH_SIX_KNOWLEDGE_QA_ORIGIN ?? "http://127.0.0.1:3038";
assert.ok(["127.0.0.1", "localhost"].includes(new URL(origin).hostname), "Knowledge browser checks only target a local isolated app");
const bookFile = argument("book") ?? process.env.ENGLISH_SIX_KNOWLEDGE_QA_BOOK;
assert.ok(bookFile, "Pass --book=/path/to/the/local-reviewed-or-synthetic-book.json used by the isolated server");
const book = JSON.parse(await readFile(bookFile, "utf8"));
const { assertEnglishSixKnowledgeBook } = await loadHolidayTestModule("src/lib/english-six-knowledge.ts");
assertEnglishSixKnowledgeBook(book);
const family = await loadHolidayTestModule("src/lib/family-access.ts");
assert.ok(family.isFamilyAccessConfigured(), "Set the disposable local FAMILY_ACCESS_PASSWORD and FAMILY_ACCESS_SECRET before testing auth");
const runtime = argument("playwright");
const { chromium } = await import(runtime ? pathToFileURL(runtime).href : "playwright");
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {}) });
const output = argument("output") ?? path.join(appRoot, "tmp/english-six-knowledge-browser");
await mkdir(output, { recursive: true });
const subject = "qa-english-knowledge", home = `${origin}/subjects/${subject}`, base = `${home}/english/six-knowledge`;
const errors = [], writes = [], pdfRequests = [], checks = [];
const normalize = value => value.replace(/\s+/gu, " ").trim();
const inlineText = runs => runs.map(run => run.text).join("");
const styledRuns = runs => runs.reduce((result, run) => {
  const next = { text: run.text, bold: !!run.bold, italic: !!run.italic, underline: !!run.underline };
  const last = result.at(-1);
  if (last && last.bold === next.bold && last.italic === next.italic && last.underline === next.underline) last.text += next.text;
  else if (next.text) result.push(next);
  return result;
}, []);
const paragraphText = block => block.kind === "paragraph" ? [inlineText(block.runs)] : block.kind === "callout" ? block.paragraphs.map(inlineText) : [];
// The source audit found exactly these four ASCII IPA forms without ipa:true.
// Ordinary alternatives (am / is / are) must never be counted as pronunciation.
const ipaRuns = unit => unit.sections.flatMap(section => section.blocks.flatMap(block => block.kind === "paragraph" ? block.runs : block.kind === "callout" ? block.paragraphs.flat() : block.kind === "table" ? [...(block.headers ?? []), ...block.rows.flat()].flat() : [])).flatMap(run => run.ipa ? [run.text] : [...run.text.matchAll(/(?<![A-Za-z])\/(?:t|d|sel|red)\/(?![A-Za-z])/g)].map(match => match[0]));
const ipaLayoutChecks = [];
const expectedTotals = book.units.reduce((total, unit) => ({
  sections: total.sections + unit.sections.length,
  blocks: total.blocks + unit.sections.reduce((n, section) => n + section.blocks.length, 0),
  tables: total.tables + unit.sections.reduce((n, section) => n + section.blocks.filter(block => block.kind === "table").length, 0),
  ipa: total.ipa + ipaRuns(unit).length,
}), { sections: 0, blocks: 0, tables: 0, ipa: 0 });

function attachReadOnlyGuards(context) {
  return context.route("**/*", async route => {
    const request = route.request(), url = new URL(request.url());
    if (!["GET", "HEAD"].includes(request.method())) { writes.push({ method: request.method(), pathname: url.pathname }); return route.abort(); }
    if (/\.(?:pdf|docx?)(?:$|[?#])/i.test(url.href)) pdfRequests.push(url.pathname);
    if (url.origin === new URL(origin).origin && url.pathname === `/api/subjects/${subject}`) return route.fulfill({ json: { id: subject, name: "英语", color: "#16a34a", units: [], totalWords: 0, dueCount: 0 } });
    if (url.origin === new URL(origin).origin && url.pathname.startsWith("/api/progress/")) return route.fulfill({ json: { payload: null } });
    return route.continue();
  });
}
async function noOverflow(page, label) {
  const result = await page.evaluate(() => {
    const scope = document.querySelector("[data-knowledge-reader], [data-knowledge-hub]");
    const bad = scope ? [...scope.querySelectorAll("p,h1,h2,h3,h4,th,td,dt,dd")].filter(element => {
      // Mobile tables retain a clipped thead for assistive technology. Its
      // internal text width does not represent visible page overflow.
      const head = element.closest("thead"), headStyle = head && getComputedStyle(head);
      if (headStyle?.position === "absolute" && parseFloat(headStyle.width) <= 1 && parseFloat(headStyle.height) <= 1 && headStyle.overflow === "hidden" && headStyle.clipPath === "inset(50%)") return false;
      const box = element.getBoundingClientRect();
      return box.width > 0 && box.height > 0 && element.clientWidth > 0 && element.scrollWidth > element.clientWidth + 2;
    }).map(element => ({ tag: element.tagName, clientWidth: element.clientWidth, scrollWidth: element.scrollWidth })) : [];
    return { document: document.documentElement.scrollWidth <= innerWidth + 1, bad };
  });
  assert.ok(result.document, `${label}: document has horizontal overflow`);
  assert.deepEqual(result.bad, [], `${label}: native text/table cell has horizontal overflow`);
}
async function singleColumn(locator, label) {
  const boxes = await locator.evaluateAll(elements => elements.map(element => { const r = element.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, bottom: r.bottom }; }));
  assert.ok(boxes.length > 1, `${label}: entries missing`);
  boxes.forEach((box, index) => {
    assert.ok(Math.abs(box.x - boxes[0].x) <= 1 && Math.abs(box.width - boxes[0].width) <= 1, `${label}: content must use one full column`);
    if (index) assert.ok(box.y >= boxes[index - 1].bottom - 1, `${label}: entries must not sit side by side`);
  });
}
async function assertNativeContent(page, unit) {
  const article = page.getByRole("article", { name: `Unit ${unit.number} 知识点正文`, exact: true });
  await article.waitFor();
  assert.equal(await article.locator("iframe,embed,object,canvas,[data-knowledge-section] img").count(), 0, "Knowledge must use native text and tables");
  assert.equal(await article.locator(`figure[data-picture-words="${unit.number}"] img`).count(), 1);
  assert.equal(await page.locator(`figure[data-picture-prompt="${unit.number}"] img`).count(), 1);
  const actual = await article.locator("[data-knowledge-section]").evaluateAll(sections => {
    const styled = element => {
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT), result = [];
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const parent = node.parentElement;
        if (!node.textContent || parent.closest('button,[aria-hidden="true"]')) continue;
        const next = { text: node.textContent, bold: !!parent.closest("strong"), italic: !!parent.closest("em"), underline: !!parent.closest("u") };
        const last = result.at(-1);
        if (last && last.bold === next.bold && last.italic === next.italic && last.underline === next.underline) last.text += next.text;
        else result.push(next);
      }
      return result;
    };
    return sections.map(section => ({
    id: section.id, text: section.textContent, headings: [...section.querySelectorAll("h2,h3,h4")].map(node => node.textContent),
    tables: [...section.querySelectorAll("table")].map(table => [...table.rows].map(row => [...row.cells].map(cell => (cell.querySelector("[data-knowledge-cell]") ?? cell).textContent))),
    blocks: [...section.querySelectorAll('h3,h4,p,table,aside[role="note"]')].filter(node => !(node.tagName === "P" && node.closest('aside[role="note"],table'))).map(node => {
      if (node.tagName === "TABLE") return { kind: "table", rows: [...node.rows].map(row => [...row.cells].map(cell => (cell.querySelector("[data-knowledge-cell]") ?? cell).textContent)) };
      if (node.tagName === "ASIDE") return { kind: "callout", paragraphs: [...node.querySelectorAll("p")].map(paragraph => paragraph.textContent) };
      return { kind: node.tagName === "P" ? "paragraph" : "heading", text: node.textContent };
    }),
    formats: [...section.querySelectorAll('p,table,aside[role="note"]')].filter(node => !(node.tagName === "P" && node.closest('aside[role="note"],table'))).map(node => {
      if (node.tagName === "TABLE") return [...node.rows].map(row => [...row.cells].map(cell => styled(cell.querySelector("[data-knowledge-cell]") ?? cell)));
      if (node.tagName === "ASIDE") return [...node.querySelectorAll("p")].map(styled);
      return styled(node);
    }),
  }));
  });
  assert.equal(actual.length, unit.sections.length, `Unit ${unit.number}: every section is rendered`);
  for (const [index, expected] of unit.sections.entries()) {
    const shown = actual[index];
    assert.equal(shown.id, expected.id, `Unit ${unit.number}: section order/id`);
    const originalBlocks = expected.blocks.map(block => block.kind === "table" ? { kind: "table", rows: [...(block.headers ? [block.headers] : []), ...block.rows].map(row => row.map(inlineText)) }
      : block.kind === "callout" ? { kind: "callout", paragraphs: block.paragraphs.map(inlineText) }
      : { kind: block.kind, text: block.kind === "heading" ? block.text : inlineText(block.runs) });
    assert.ok(JSON.stringify(shown.blocks) === JSON.stringify(originalBlocks), `${expected.id}: original text, table-cell order and formatting fragments must not be changed by phonetic layout`);
    const originalFormats = expected.blocks.filter(block => block.kind !== "heading").map(block => block.kind === "table"
      ? [...(block.headers ? [block.headers] : []), ...block.rows].map(row => row.map(styledRuns))
      : block.kind === "callout" ? block.paragraphs.map(styledRuns) : styledRuns(block.runs));
    assert.ok(JSON.stringify(shown.formats) === JSON.stringify(originalFormats), `${expected.id}: original bold, italic and underline formatting must remain on the same text`);
    assert.ok(shown.headings.map(normalize).includes(normalize(expected.title)), `${expected.id}: section title missing`);
    for (const block of expected.blocks) {
      if (block.kind === "heading") assert.ok(shown.headings.map(normalize).includes(normalize(block.text)), `${expected.id}: native heading missing`);
      for (const text of paragraphText(block)) assert.ok(normalize(shown.text).includes(normalize(text)), `${expected.id}: paragraph or example was omitted/truncated`);
    }
    const expectedTables = expected.blocks.filter(block => block.kind === "table").map(block => [...(block.headers ? [block.headers] : []), ...block.rows].map(row => row.map(cell => normalize(inlineText(cell)))));
    assert.ok(JSON.stringify(shown.tables.map(table => table.map(row => row.map(normalize)))) === JSON.stringify(expectedTables), `${expected.id}: native table cells must preserve full source text`);
  }
  const shownIpa = (await article.locator("[data-ipa]").allTextContents()).map(normalize);
  assert.ok(JSON.stringify(shownIpa.sort()) === JSON.stringify(ipaRuns(unit).map(normalize).sort()), `Unit ${unit.number}: every marked and reviewed inferred IPA must remain visible native text exactly once`);
  assert.ok(!(await article.innerText()).includes("\ufffd"), `Unit ${unit.number}: replacement glyph in rendered text`);
  await singleColumn(article.locator("[data-knowledge-section]"), `Unit ${unit.number} sections`);
}
async function assertPhoneticLayout(page, unit, width) {
  const result = await page.getByRole("article", { name: `Unit ${unit.number} 知识点正文`, exact: true }).evaluate((article, viewportWidth) => {
    const result = { ipa: 0, pairedAfterMeaning: 0, tableAfterMeaning: 0, standaloneInline: 0, failures: [] };
    // The next flex item may wrap intact to a later line. A same-line item
    // must sit to the right of the preceding meaning, rather than below word.
    const follows = (after, before) => after.top >= before.bottom - 1
      || Math.abs(after.top - before.top) < Math.max(after.height, before.height) * .6 && after.left >= before.right - 1;
    for (const ipa of article.querySelectorAll("[data-ipa]")) {
      const sound = ipa.getBoundingClientRect();
      result.ipa++;
      if (!sound.width || !sound.height) { result.failures.push({ issue: "IPA hidden", ipa: ipa.textContent }); continue; }
      const entry = ipa.closest("[data-phonetic-entry]"), row = ipa.closest("[data-phonetic-row]");
      const word = entry?.querySelector("[data-phonetic-word]") ?? row?.querySelector("[data-phonetic-word]");
      if (word) {
        if (entry) {
          const meaning = entry.querySelector("[data-phonetic-meaning]"), soundGroup = ipa.closest("[data-phonetic-sound]");
          const anchor = meaning ?? word;
          const order = [word, ...(meaning ? [meaning] : []), soundGroup].map(element => Number(getComputedStyle(element).order));
          if (entry.tagName === "RUBY" || !soundGroup || !order.every((value, index) => !index || value > order[index - 1]) || !follows(sound, anchor.getBoundingClientRect()))
            result.failures.push({ issue: "IPA must follow the word and its Chinese meaning in visual reading order", ipa: ipa.textContent, word: word.textContent, meaning: meaning?.textContent, order, sound: sound.toJSON(), anchor: anchor.getBoundingClientRect().toJSON() });
          result.pairedAfterMeaning++;
        } else {
          const cells = row.querySelectorAll("td"), meaning = cells[3];
          const expected = [cells[0], cells[1], cells[3], cells[2]];
          if (cells.length !== 4 || !expected.slice(1).every((cell, index) => viewportWidth > 640
            ? cell.getBoundingClientRect().left >= expected[index].getBoundingClientRect().right - 1
            : follows(cell.getBoundingClientRect(), expected[index].getBoundingClientRect())))
            result.failures.push({ issue: "Vocabulary table must read word, POS, Chinese meaning, IPA", ipa: ipa.textContent, word: word.textContent, meaning: meaning?.textContent });
          result.tableAfterMeaning++;
        }
      } else {
        const standalone = ipa.closest("[data-phonetic-standalone]");
        if (!standalone || getComputedStyle(standalone).display !== "inline") result.failures.push({ issue: "Unpaired phoneme must remain inline", ipa: ipa.textContent });
        result.standaloneInline++;
      }
    }
    return result;
  }, width);
  assert.equal(result.ipa, ipaRuns(unit).length, `Unit ${unit.number} ${width}px: complete IPA layout coverage`);
  assert.deepEqual(result.failures, [], `Unit ${unit.number} ${width}px at 150%: phonetic placement failure`);
  assert.equal(await page.locator('[data-knowledge-audio-dock],aside[aria-label="当前英文朗读"]').count(), 0);
  ipaLayoutChecks.push({ unit: unit.number, width, ...result });
}
function uniqueNeedle(unit) {
  const texts = unit.sections.flatMap(section => section.blocks.flatMap(paragraphText));
  const longest = texts.flatMap(text => text.match(/[\p{L}\p{M}\p{N} ，。:;／/()ˈˌː]+/gu) ?? []).sort((a, b) => b.length - a.length)[0];
  assert.ok(longest?.length >= 20, `Unit ${unit.number}: fixture needs a meaningful paragraph for auth leakage check`);
  return longest.slice(0, Math.min(48, longest.length));
}
async function authChecks() {
  const anonymous = await browser.newContext();
  try {
    for (const suffix of ["", ...book.units.map(unit => `/${unit.number}`)]) {
      const response = await anonymous.request.get(base + suffix);
      assert.equal(response.status(), 200, "Anonymous pages are handled by the root login gate");
      const html = await response.text();
      assert.match(html, /访问密码|Family Access/, "Anonymous page must show login");
      for (const unit of book.units) assert.ok(!html.includes(uniqueNeedle(unit)), `Anonymous HTML leaked Unit ${unit.number} source text`);
      const rsc = await anonymous.request.get(base + suffix, { headers: { RSC: "1", "Next-Router-Prefetch": "1" } });
      assert.equal(rsc.status(), 200);
      const payload = await rsc.text();
      for (const unit of book.units) assert.ok(!payload.includes(uniqueNeedle(unit)), `Anonymous RSC leaked Unit ${unit.number} source text`);
    }
    const invalid = await browser.newContext();
    try {
      await invalid.addCookies([{ name: family.FAMILY_ACCESS_COOKIE, value: "v1.9999999999999.invalid", url: origin }]);
      const denied = await invalid.request.get(`${base}/1`);
      assert.match(await denied.text(), /访问密码|Family Access/);
    } finally { await invalid.close(); }
    checks.push("All 9 routes protect anonymous HTML/RSC; invalid auth token rejected");
  } finally { await anonymous.close(); }
}
const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
await attachReadOnlyGuards(context);
await context.addCookies([{ name: family.FAMILY_ACCESS_COOKIE, value: family.createFamilyAccessToken(), url: origin }]);
const page = await context.newPage();
page.on("pageerror", error => errors.push(error.message));
try {
  await authChecks();
  await page.goto(home);
  const entry = page.getByRole("link", { name: /^查知识点/ });
  await entry.waitFor();
  assert.equal(await entry.getAttribute("href"), `/subjects/${subject}/english/six-knowledge`);
  const consolidated = await page.evaluate(({ knowledge, vocab, six }) => {
    const fresh = document.querySelector(`a[href="${knowledge}"]`), previous = document.querySelector(`a[href="${vocab}"]`), old = document.querySelector(`a[href="${six}"]`);
    return !!fresh && !!previous && !!old && document.querySelectorAll(`a[href="${knowledge}"]`).length === 1 &&
      !document.querySelector('a[href$="/english/annual-knowledge"]');
  }, { knowledge: `/subjects/${subject}/english/six-knowledge`, vocab: `/subjects/${subject}/vocab`, six: `/subjects/${subject}/english/six` });
  assert.ok(consolidated, "Exactly one combined knowledge link, with vocabulary and Six retained");
  await entry.click();
  await page.locator("[data-knowledge-hub]").waitFor();
  checks.push("English homepage shows one illustrated knowledge guide; existing Six and vocabulary retained");
  for (const width of widths) {
    await page.setViewportSize({ width, height: width > 700 ? 1000 : 844 });
    await page.goto(base);
    const directory = page.getByRole("navigation", { name: "六上知识点单元目录", exact: true });
    await directory.waitFor();
    assert.equal(await page.locator("a[data-annual-chapter]").count(), 55);
    const cards = directory.locator("a[data-unit]");
    assert.equal(await cards.count(), 8);
    for (const [index, unit] of book.units.entries()) {
      assert.equal(await cards.nth(index).getAttribute("data-unit"), String(unit.number));
      assert.equal(await cards.nth(index).getAttribute("href"), `/subjects/${subject}/english/six-knowledge/${unit.number}`);
      assert.ok((await cards.nth(index).innerText()).includes(unit.title));
    }
    await singleColumn(cards, `${width}px unit directory`);
    await noOverflow(page, `${width}px directory`);

    for (const unit of book.units) {
      await page.goto(`${base}/${unit.number}`);
      await page.locator(`[data-knowledge-reader][data-unit="${unit.number}"]`).waitFor();
      const challenge = page.locator("[data-picture-prompt]");
      await challenge.waitFor();
      assert.equal(await page.getByRole("article", { name: /知识点正文/ }).count(), 0);
      const options = challenge.getByRole("group", { name: "选词补全句子" }).getByRole("button");
      assert.equal(await options.count(), 3);
      for (let i = 0; i < 3; i++) {
        await options.nth(i).click();
        if (await options.first().isDisabled()) break;
        assert.match(await challenge.getByRole("status").textContent(), /再试试/);
      }
      assert.match(await challenge.getByRole("status").textContent(), /选对了/);
      await challenge.locator("summary").click();
      assert.match(await challenge.locator("details").innerText(), /[\u3400-\u9fff]{4,}/);
      await page.getByRole("link", { name: /开始学第 1 节/ }).click();
      await page.locator(`[data-study-section="${unit.sections[0].id}"]`).waitFor();
      assert.equal(await page.locator("[data-study-section]").count(), 1);
      await page.getByRole("button", { name: "遮住自测" }).click();
      await page.getByRole("button", { name: "显示内容" }).click();
      await page.getByRole("combobox", { name: "选择本单元章节" }).selectOption(unit.sections.at(-1).id);
      await page.locator(`[data-study-section="${unit.sections.at(-1).id}"]`).waitFor();
      assert.equal(await page.getByRole("link", { name: /练一练本单元/ }).getAttribute("href"),
        `/subjects/${subject}/english/extension-practice/unit-${unit.number}`);
      await noOverflow(page, `${width}px Unit ${unit.number} cards`);
      await page.getByRole("button", { name: "查看原文" }).click();
      await page.getByRole("link", { name: "← 回到本节学习卡" }).first().click();
      await page.locator(`[data-study-section="${unit.sections[0].id}"]`).waitFor();
      await page.getByRole("button", { name: "查看原文" }).click();
      const selection = page.getByRole("navigation", { name: "选择单元", exact: true });
      assert.equal(await selection.getByRole("link").count(), 8);
      assert.equal(await selection.locator('[aria-current="page"]').getAttribute("href"), `/subjects/${subject}/english/six-knowledge/${unit.number}`);
      const paragraph = page.getByRole("article", { name: `Unit ${unit.number} 知识点正文`, exact: true }).locator("p").first();
      const initial = await paragraph.evaluate(element => parseFloat(getComputedStyle(element).fontSize));
      const larger = page.getByRole("button", { name: "增大字号", exact: true });
      for (let step = 0; step < 5; step++) await larger.click();
      assert.equal(await page.getByLabel("当前字号", { exact: true }).innerText(), "150%");
      assert.ok(Math.abs((await paragraph.evaluate(element => parseFloat(getComputedStyle(element).fontSize))) / initial - 1.5) < .02);
      await assertNativeContent(page, unit);
      await assertPhoneticLayout(page, unit, width);
      const chapters = page.getByRole("navigation", { name: "本单元章节", exact: true });
      const navigationBox = await chapters.boundingBox(), articleBox = await page.getByRole("article", { name: `Unit ${unit.number} 知识点正文`, exact: true }).boundingBox();
      assert.ok(navigationBox && articleBox && articleBox.y >= navigationBox.y + navigationBox.height - 1, "Chapter navigation must be above the native content");
      assert.equal(await chapters.locator('a[href^="#"]').count(), unit.sections.length);
      for (const section of [unit.sections[0], unit.sections.at(-1)]) {
        await chapters.locator(`a[href="#${section.id}"]`).click();
        await page.waitForFunction(id => {
          const target = document.getElementById(id);
          if (!target) return false;
          const box = target.getBoundingClientRect();
          return box.top >= 0 && box.top < innerHeight * .8;
        }, section.id);
        assert.equal(decodeURIComponent(new URL(page.url()).hash), `#${section.id}`);
      }
      const adjacent = page.getByRole("navigation", { name: "前后单元", exact: true });
      const previous = adjacent.locator('a[rel="prev"]'), next = adjacent.locator('a[rel="next"]');
      assert.equal(await previous.count(), unit.number > 1 ? 1 : 0);
      assert.equal(await next.count(), unit.number < 8 ? 1 : 0);
      if (unit.number > 1) assert.equal(await previous.getAttribute("href"), `/subjects/${subject}/english/six-knowledge/${unit.number - 1}`);
      if (unit.number < 8) assert.equal(await next.getAttribute("href"), `/subjects/${subject}/english/six-knowledge/${unit.number + 1}`);
      await noOverflow(page, `${width}px Unit ${unit.number}`);
      if (unit.number === 1 && width === 1280) {
        const row = page.locator('[data-phonetic-row="vocabulary"]').first();
        await row.evaluate(element => { document.documentElement.style.scrollBehavior = "auto"; window.scrollTo({ top: scrollY + element.getBoundingClientRect().top - 130, behavior: "instant" }); });
        await page.screenshot({ path: path.join(output, "phonetic-vocabulary-1280.png"), fullPage: false });
      }
      if (unit.number === 8 && width === 320) {
        const row = page.locator('[data-speech-item="unit-8-supplement-b15-r13-c1"]').locator("xpath=ancestor::tr");
        await row.evaluate(element => { document.documentElement.style.scrollBehavior = "auto"; window.scrollTo({ top: scrollY + element.getBoundingClientRect().top - 100, behavior: "instant" }); });
        await page.screenshot({ path: path.join(output, "phonetic-after-meaning-320.png"), fullPage: false });
      }
    }
    checks.push(`${width}px: 8 complete native units, semantic tables/IPA after Chinese meanings at 150%, original source order/styles, section anchors, previous/next, no horizontal overflow`);
  }
  checks.push("All original blocks/cells remain unchanged and marked/inferred IPA are covered across every selected viewport at 150%");
  await page.goto(`${base}/1`);
  await page.getByRole("button", { name: "查看原文" }).click();
  const next = page.getByRole("navigation", { name: "前后单元", exact: true }).locator('a[rel="next"]');
  await next.click(); await page.locator('[data-knowledge-reader][data-unit="2"]').waitFor();
  await page.getByRole("button", { name: "查看原文" }).click();
  await page.getByRole("navigation", { name: "前后单元", exact: true }).locator('a[rel="prev"]').click();
  await page.locator('[data-knowledge-reader][data-unit="1"]').waitFor();
  checks.push("Previous/next links navigate to the correct unit");
  for (const invalid of ["0", "9", "01", "not-a-unit"]) {
    const response = await context.request.get(`${base}/${invalid}`);
    assert.equal(response.status(), 404, "Invalid unit routes must not select a fallback lesson");
  }
  checks.push("Invalid unit routes return 404");
  assert.equal(await page.locator("iframe,embed,object").count(), 0);
  assert.deepEqual(writes, [], "Reading must not send student-record mutations");
  assert.deepEqual(pdfRequests, [], "Native reading must not depend on PDF/Office assets");
  assert.deepEqual(errors, [], "Browser errors");
  const report = { status: "pass", units: 8, ...expectedTotals, viewportChecks: widths.length * book.units.length, widths, fontScale: "150%", ipaLayoutChecks, checks, errors, blockedMutations: writes, pdfRequests, studentRecordWrites: 0 };
  await writeFile(path.join(output, "report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ ...report, output }));
} catch (error) {
  await page.screenshot({ path: path.join(output, "failure.png"), fullPage: false }).catch(() => {});
  await writeFile(path.join(output, "failure.json"), JSON.stringify({ url: page.url(), errors, writes, pdfRequests }, null, 2));
  throw error;
} finally { await browser.close(); }
