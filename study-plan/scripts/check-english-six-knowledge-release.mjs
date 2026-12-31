import assert from "node:assert/strict";
import { checkEnglishTerm } from "./check-english-term.mjs";
import { createHmac } from "node:crypto";
import nextEnv from "@next/env";
import { loadHolidayTestModule } from "./holiday-math-test-utils.mjs";

nextEnv.loadEnvConfig(process.cwd());
const port = Number(process.argv[2] ?? 3002);
assert.ok([3001, 3002, 3038].includes(port));
const base = `http://127.0.0.1:${port}`;
const secret = (process.env.FAMILY_ACCESS_SECRET || process.env.FAMILY_ACCESS_PASSWORD || "").trim();
assert.ok(secret && process.env.FAMILY_ACCESS_PASSWORD?.trim());
const payload = `v1.${Date.now() + 5 * 60 * 1000}`;
const token = `${payload}.${createHmac("sha256", secret).update(payload).digest("base64url")}`;
const headers = { Cookie: `congcong_family_access=${token}` };
const subject = "8bd6f79b-99f5-4e68-a961-872d60d260b1";
const hub = `/subjects/${subject}/english/six-knowledge`;
const get = async (route, authenticated = true, rsc = false) => {
  const url = new URL(route, base);
  // Next 16.5 expects an empty cache key for a navigation with no router state.
  // Keep redirects manual so we verify the actual private page or flight response.
  if (rsc) url.searchParams.set("_rsc", "");
  const response = await fetch(url, {
    headers: { ...(authenticated ? headers : {}), ...(rsc ? { RSC: "1" } : {}) },
    signal: AbortSignal.timeout(30000), redirect: "manual",
  });
  if (rsc) assert.match(response.headers.get("content-type") ?? "", /^text\/x-component/);
  return { response, text: await response.text() };
};
const { getEnglishSixKnowledgeBook } = await loadHolidayTestModule("src/server/english-six-knowledge.ts");
const { speechForRuns } = await loadHolidayTestModule("src/lib/english-six-knowledge-speech.ts");
const book = await getEnglishSixKnowledgeBook();
const reviewPath = `/subjects/${subject}/english/term-review`;
const review = await get(reviewPath);
assert.equal(review.response.status, 200);
assert.ok(review.text.includes('/english-term/reading.webp'));
const { firstHalf } = await loadHolidayTestModule("src/lib/english-term/units-1-4.ts");
const { secondHalf } = await loadHolidayTestModule("src/lib/english-term/units-5-8.ts");
checkEnglishTerm(review.text, [...firstHalf, ...secondHalf]);
for (const { number } of book.units) {
  const path = reviewPath + "/" + number;
  assert.ok(review.text.includes(`href="${path}"`));
  const detail = await get(path + "?point=2");
  assert.equal(detail.response.status, 200);
  assert.ok(detail.text.includes('data-lesson="2"'));
  assert.ok(detail.text.includes(`/extension-practice/unit-${number}?q=EX-${number - 1}-`));
  for (const rsc of [false, true]) {
    const guest = await get(path, false, rsc);
    assert.equal(guest.response.status, 200);
    assert.doesNotMatch(guest.text, /data-lesson=|"practice":\[|"terms":\[/);
  }
}
for (const unit of book.units) for (const section of unit.sections) {
  assert.ok(review.text.includes(`href="${hub}/${unit.number}#${section.id}"`), section.id);
}
for (const rsc of [false, true]) {
  const anon = await get(reviewPath, false, rsc);
  assert.equal(anon.response.status, 200);
  assert.ok(!anon.text.includes("data-term-review") && !anon.text.includes(book.units[0].sections[0].id));
}
for (const name of ["reading", "autumn", "winter", "tense"]) {
  const asset = await fetch(base + "/english-term/" + name + ".webp", { signal: AbortSignal.timeout(10000) });
  assert.equal(asset.status, 200);
  assert.equal(Buffer.from(await asset.arrayBuffer()).toString("ascii", 8, 12), "WEBP");
}
console.log("English continuous review verified with 8 units, 56 study points, 64 lesson links, 4 illustration assets and private access.");
const home = await get(hub);
assert.equal(home.response.status, 200);
assert.ok(home.text.includes("data-knowledge-hub"));
for (const unit of book.units) assert.ok(home.text.includes(`${hub}/${unit.number}`));
assert.equal((home.text.match(/data-annual-chapter="/g) ?? []).length, 55);
const pictures = ["cover", ...Array.from({ length: 12 }, (_, i) => i + 1), ...book.units.map(u => "word-" + u.number)];
for (const name of pictures) {
  const path = "/english-knowledge/" + name + ".webp";
  const asset = await fetch(base + path, { signal: AbortSignal.timeout(10000) });
  assert.equal(asset.status, 200, path);
  assert.ok(asset.headers.get("content-type")?.includes("image/webp"));
  assert.equal(Buffer.from(await asset.arrayBuffer()).toString("ascii", 8, 12), "WEBP", path);
}
let nativeTables = 0, englishPlayButtons = 0;
for (const unit of book.units) {
  const { response, text } = await get(`${hub}/${unit.number}`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("cache-control") ?? "", port === 3038 ? /private|no-store|no-cache/ : /private|no-store/);
  assert.ok(text.includes("data-knowledge-reader") && text.includes(`data-unit="${unit.number}"`));
  assert.ok(text.includes("data-knowledge-audio-controls"));
  assert.ok(text.includes(`data-picture-prompt="${unit.number}"`) && text.includes(`data-picture-words="${unit.number}"`));
  const fields = block => block.kind === "paragraph" ? [block.runs] : block.kind === "callout" ? block.paragraphs : block.kind === "table" ? block.rows.flat() : [];
  const expectedAudio = unit.sections.flatMap(section => section.blocks.flatMap(fields)).filter(runs => speechForRuns(runs).length).length;
  assert.ok(expectedAudio > 0);
  assert.equal([...text.matchAll(/data-speech-item=/g)].length, expectedAudio);
  englishPlayButtons += expectedAudio;
  for (const section of unit.sections) {
    assert.ok(text.includes(`id="${section.id}"`));
    assert.ok(text.includes(`data-speech-item="${section.id}-b`));
  }
  assert.doesNotMatch(text, /<(?:iframe|embed|object)\b|application\/pdf/i);
  const count = [...text.matchAll(/<table(?:\s|>)/g)].length;
  assert.equal(count, unit.sections.flatMap(section => section.blocks).filter(block => block.kind === "table").length);
  nativeTables += count;
  // Test both the ordinary document and React navigation payload. Public unit
  // names can appear in metadata, but no reader body or lesson props may leak.
  for (const rsc of [false, true]) {
    const anonymous = await get(`${hub}/${unit.number}`, false, rsc);
    assert.equal(anonymous.response.status, 200);
    assert.ok(!anonymous.text.includes("data-knowledge-reader"));
    assert.ok(!anonymous.text.includes(unit.sections[0].id));
    assert.ok(!anonymous.text.includes('"blocks":'));
    assert.ok(!anonymous.text.includes("data-speech-item=") && !anonymous.text.includes("data-knowledge-audio-controls"));
  }
}
const anonymousHub = await get(hub, false);
assert.ok(!anonymousHub.text.includes("data-knowledge-hub"));
for (const id of ["0", "9", "01", "1.0"]) assert.equal((await get(`${hub}/${id}`)).response.status, 404);
assert.equal(nativeTables, 139);
console.log(JSON.stringify({ passed: true, compiledUnitPages: 8, compiledSections: 64,
  nativeTables, englishPlayButtons, anonymousHtmlAndRscProtected: true, learnerWrites: 0 }));

const examPath = `/subjects/${subject}/english/final-exams`;
const directory = await get(examPath);
assert.equal(directory.response.status, 200);
for (let n = 1; n <= 10; n++) {
  assert.ok(directory.text.includes(`href="${examPath}/${n}"`));
  const exam = await get(examPath + "/" + n);
  assert.equal(exam.response.status, 200);
  assert.equal((exam.text.match(/data-question="/g) || []).length, 70);
  assert.equal((exam.text.match(/<img [^>]*src="data:image\/svg/g) || []).length, 6);
  assert.ok(exam.text.includes("短文首字母填空"));
  assert.doesNotMatch(exam.text, /"marks":\[|参考范文|听力原文/);
  const track = await fetch(base + "/api/english/final-exams/media/" + n + ".mp3", {
    headers: { ...headers, Range: "bytes=0-15" }, signal: AbortSignal.timeout(8000),
  });
  assert.equal(track.status, 206);
  assert.equal((await track.arrayBuffer()).byteLength, 16);
}
const blankPaper = await fetch(base + "/api/english/final-exams/media/student.pdf", { method: "HEAD", headers });
assert.equal(blankPaper.status, 200);
assert.equal(blankPaper.headers.get("content-type"), "application/pdf");
const privateExam = await get(examPath + "/1", false);
assert.doesNotMatch(privateExam.text, /data-english-paper=|data-question=/);
console.log("English final exams verified: 10 papers, 700 items, private audio ranges and student PDF.");

const writtenIndex = await get(examPath + "?set=written");
assert.equal(writtenIndex.response.status, 200);
const advancedIndex = await get(examPath + "?set=advanced");
assert.equal(advancedIndex.response.status, 200);
const sprintIndex = await get(examPath + "?set=sprint");
assert.equal(sprintIndex.response.status, 200);
for (const name of ["student", "answers"]) {
  assert.ok(writtenIndex.text.includes("written-" + name + ".pdf"));
  assert.ok(sprintIndex.text.includes("written-sprint-" + name + ".pdf"));
  assert.ok(advancedIndex.text.includes("written-advanced-" + name + ".pdf"));
}
const writtenMedia = base + "/api/english/final-exams/media/written-";
for (let n = 11; n <= 40; n++) {
  const path = examPath + "/" + n;
  const link = 'href="' + path + '"';
  assert.equal(writtenIndex.text.includes(link), n <= 20);
  assert.equal(advancedIndex.text.includes(link), n > 20 && n <= 30);
  assert.equal(sprintIndex.text.includes(link), n > 30);
  const blank = await get(path);
  assert.equal(blank.response.status, 200);
  assert.equal((blank.text.match(/data-question="/g) || []).length, 40);
  assert.equal((blank.text.match(/type="radio"/g) || []).length, 75);
  assert.equal((blank.text.match(/<input [^>]*type="text"/g) || []).length, 15);
  assert.doesNotMatch(blank.text, /data-written-key=|参考范文|<audio|<textarea|"marks":\[|"why":/);
  const annotated = await get(path + "?review=1");
  assert.equal((annotated.text.match(/data-written-key="/g) || []).length, 40);
  assert.match(annotated.text, /参考答案与解析/);
}
for (const name of ["student", "answers", "advanced-student", "advanced-answers", "sprint-student", "sprint-answers", ...Array.from({length:30}, (_,i) => 11+i)]) {
  const res = await fetch(writtenMedia + name + ".pdf", {
    headers: { ...headers, Range: "bytes=0-4" }, signal: AbortSignal.timeout(8000),
  });
  assert.equal(res.status, 206);
  assert.equal(res.headers.get("content-type"), "application/pdf");
  assert.equal(await res.text(), "%PDF-");
}
assert.equal((await fetch(writtenMedia + "answers.pdf", { method:"HEAD" })).status, 401);
assert.doesNotMatch((await get(examPath + "/11?review=1", false)).text, /data-written-key=|参考范文/);
assert.equal((await fetch(writtenMedia + "advanced-answers.pdf", { method:"HEAD" })).status, 401);
assert.doesNotMatch((await get(examPath + "/30?review=1", false)).text, /data-written-key=|参考范文/);
assert.equal((await fetch(writtenMedia + "sprint-answers.pdf", { method:"HEAD" })).status, 401);
assert.doesNotMatch((await get(examPath + "/40?review=1", false)).text, /data-written-key=|参考范文/);
console.log("Written exams verified: 30 papers, paired solutions and printable PDFs.");

// These checks only read material. Never create an attempt in a release preflight.
const sourceIndex = await get(examPath + "?set=source");
assert.equal(sourceIndex.response.status, 200);
const sourceIds = Array.from({ length: 15 }, (_, i) => 41 + i);
const itemNumbers = Array.from({ length: 40 }, (_, i) => i + 1);
for (const id of sourceIds) {
  const path = examPath + "/" + id;
  assert.ok(sourceIndex.text.includes('href="' + path + '"'));
  const blank = await get(path);
  assert.equal(blank.response.status, 200, path);
  assert.ok(blank.text.includes("第 " + (id - 40) + " 卷"), "Displayed source paper " + (id - 40));
  assert.deepEqual([...blank.text.matchAll(/data-question="(\d+)"/g)].map(m => Number(m[1])), itemNumbers, path);
  assert.ok(!/data-written-key=|<audio|<textarea|"marks":\[|"why":|"answer":/.test(blank.text), "Unexpected fields on source exam " + id);
  const review = await get(path + "?review=1");
  assert.equal(review.response.status, 200, path);
  const reviewBody = review.text.match(/<main\b[^>]*data-written-paper[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? "";
  const units = [...reviewBody.replaceAll("<!-- -->", "").matchAll(/查看原题 · Unit ([1-8]) /g)].map(m => m[1]);
  assert.equal(units.length, 40, "Missing source references at " + path);
  assert.equal(new Set(units).size, 8, "Expected all eight source units at " + path);
  assert.deepEqual([...review.text.matchAll(/data-written-key="(\d+)"/g)].map(m => Number(m[1])), itemNumbers, path);
}
for (const name of ["source-student", "source-answers", ...sourceIds]) {
  const url = writtenMedia + name + ".pdf";
  if (typeof name === "string") assert.ok(sourceIndex.text.includes("written-" + name + ".pdf"));
  const res = await fetch(url, { headers: { ...headers, Range: "bytes=0-4" }, signal: AbortSignal.timeout(15000) });
  assert.equal(res.status, 206, "Source print " + name);
  assert.equal(res.headers.get("content-type"), "application/pdf");
  assert.equal(await res.text(), "%PDF-");
}
for (const name of ["source-student", "source-answers", 41]) {
  assert.equal((await fetch(writtenMedia + name + ".pdf", { method: "HEAD" })).status, 401);
}
for (const suffix of ["/41", "/55?review=1"]) {
  assert.ok(!/data-question=|data-written-key=/.test((await get(examPath + suffix, false)).text));
}
console.log("Original English exams verified: 15 authenticated papers, 600 prompts and explanations, 17 PDFs.");

const focusPath = `/subjects/${subject}/english/focus`;
for (const [letter, size] of [["t",16], ["k",32]]) {
  const home = await get(focusPath + "?tab=" + letter);
  assert.equal(home.response.status,200);
  assert.equal((home.text.match(/data-focus-entry="/g) || []).length,size);
  for (let i = 1; i <= size; i++) {
    const id = letter + String(i).padStart(2,"0");
    assert.ok(home.text.includes(`href="${focusPath}/${id}"`));
    const page = await get(focusPath + "/" + id);
    assert.equal(page.response.status,200);
    assert.ok(page.text.includes(`data-focus-start="${id}"`));
  }
}
for (const code of ["t01","t16"]) {
  for (let i = 1; i <= 30; i++) {
    const url = base + "/api/english/focus/audio/" + code + "-" + i + ".mp3";
    const req = await fetch(url,{ headers: { ...headers, Range:"bytes=0-15" }, signal:AbortSignal.timeout(8000) });
    assert.equal(req.status,206);
    assert.equal((await req.arrayBuffer()).byteLength,16);
    if (i===1) assert.equal((await fetch(url,{ method:"HEAD", signal:AbortSignal.timeout(8000) })).status,401);
  }
}
for (const rsc of [false,true]) {
  const guest = await get(focusPath+"/t16",false,rsc);
  assert.ok(!guest.text.includes("data-focus-start") && !guest.text.includes("/api/english/focus/audio/"));
}
console.log("English focus verified: 48 modules, 60 audio ranges, anonymous access protected, no answers submitted.");
