// Compile the reviewed student material inside a fresh release *before* running
// grading, download and HTTP checks. Never write a running site's content.
// A clean checkout retains the encrypted source, so builds are reproducible.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { brotliCompressSync, brotliDecompressSync } from "node:zlib";
import AdmZip from "adm-zip";
import { PDFDocument } from "pdf-lib";
import { appRoot, loadHolidayTestModule } from "./holiday-math-test-utils.mjs";

const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const loadJSON = async file => JSON.parse(await readFile(file, "utf8"));
const codec = await loadHolidayTestModule("src/server/english-six-knowledge-envelope.ts");

function applyEdits(paper, { changes }, checks) {
  assert.equal(paper.questions.length, 50);
  assert.deepEqual(changes.map(c => c.index), checks.questions);
  for (const change of changes) {
    const question = paper.questions[change.index - 1];
    assert.ok(question && Object.keys(change).every(key => ["index", "stem", "figure", "fields"].includes(key)));
    if (change.stem) question.stem = change.stem;
    if (change.figure) {
      assert.ok(!question.grid && change.figure.startsWith("<svg "));
      question.figure = change.figure;
    }
    if (change.fields) {
      // Labels, units and the wording of choices can change. Stored response
      // identifiers, types and option values must continue to mean the same thing.
      const schema = fields => fields.map(f => [f.id, f.kind, f.options?.map(o => o.value)]);
      assert.deepEqual(schema(change.fields), schema(question.fields));
      question.fields = change.fields;
    }
    const html = JSON.stringify(question);
    assert.doesNotMatch(html, /<(?:script|iframe|foreignObject|image|object|embed|a)\b|\bon\w+\s*=|javascript:/i);
  }
  assert.equal(digest(JSON.stringify(paper.questions.map(q => q.stem))), checks.stems);
}

export async function compileMathFinalEdition(root, secret, choices = false) {
  const base = path.join(root, "content/grade-six-reviews");
  const revision = path.join(root, "content/math-final-revision");
  const metadata = path.join(root, "src/data/math-final-assessment.json");
  const catalog = path.join(root, "src/data/grade-six-reviews.json");
  const assessment = await loadJSON(metadata);
  const guides = await loadJSON(catalog);
  const student = guides.find(g => g.id === "math-final-student");
  const answers = guides.find(g => g.id === "math-final-answers");
  const pack = guides.find(g => g.id === "math-final-pack");
  const manifest = await loadJSON(path.join(revision, "edition.json"));
  const recipient = codec.englishSixKnowledgePublicKey(secret);
  const open = async file => Buffer.from(codec.decryptEnglishSixKnowledge(await loadJSON(file), secret), "base64");
  const fileFor = (asset, i) => path.join(base, asset.id + (i ? "-" + (i + 1) : "") + ".encrypted.json");
  async function readAsset(asset) {
    const chunks = [];
    for (let i = 0; i < (asset.parts ?? 1); i++) chunks.push(await open(fileFor(asset, i)));
    const bytes = Buffer.concat(chunks);
    assert.equal(digest(bytes), asset.sha256);
    return bytes;
  }
  if (choices) {
    const { choicePrintAssets } = await import("./print-math-choice-finals.mjs");
    const book = JSON.parse(brotliDecompressSync(await readAsset(assessment), { maxOutputLength: 5_000_000 }));
    assert.equal(book.length, 40);
    await choicePrintAssets(book, new AdmZip(await readAsset(pack)), saveAsset, replaceJSON, root);
    // Check the final files on disk after all individual and combined writes.
    // A combined volume part and an individual paper must never share a path.
    const printed = await loadJSON(path.join(root, "src/data/math-final-choice-print.json"));
    const physical = new Set();
    const resources = [...printed.assets];
    for (const paper of printed.papers) {
      for (const [kind, resource] of Object.entries(paper.files)) {
        assert.equal(resource.id, "math-choice-paper-"+paper.number+"-"+kind);
        assert.equal(resource.sha256, paper[kind]);
        resources.push(resource);
      }
    }
    assert.equal(resources.length, 80);
    for (const resource of resources) {
      for (let i=0;i<resource.parts;i++) {
        const filename=fileFor(resource,i);
        assert.ok(!physical.has(filename), "Overlapping print file path");
        physical.add(filename);
      }
      await readAsset(resource);
    }
    console.log("Verified 76 separate paper PDFs, 3 complete downloads and the original-question assessment on disk.");
    return;
  }
  assert.equal(assessment.sha256, manifest.source, "Rebase the editorial changes on the new edition");
  const packed = await open(path.join(revision, "revision.encrypted.json"));
  assert.equal(digest(packed), manifest.revision);
  const updates = JSON.parse(brotliDecompressSync(packed, { maxOutputLength: 12_000_000 }));
  assert.deepEqual(updates.map(p => p.number), [2,3,4,5,6,7,8,9,10]);
  const book = JSON.parse(brotliDecompressSync(await readAsset(assessment), { maxOutputLength: 2_000_000 }));
  assert.equal(book.length, 10);
  const archive = new AdmZip(await readAsset(pack));
  const combined = await PDFDocument.create();
  const combinedAnswers = await PDFDocument.create();
  async function append(pdf, target = combined) {
    const source = await PDFDocument.load(pdf, { updateMetadata: false });
    const pages = await target.copyPages(source, source.getPageIndices());
    assert.ok(pages.length);
    for (const page of pages) target.addPage(page);
  }
  // Papers 1–5 retain their individual student and solution PDFs.
  const name = n => "学生卷/第" + String(n).padStart(2, "0") + "卷-学生卷.pdf";
  await append(archive.readFile(name(1)));
  for (let n = 1; n <= 5; n++) {
    await append(archive.readFile("答案解析/第" + String(n).padStart(2, "0") + "卷-答案解析.pdf"), combinedAnswers);
  }
  for (const [i, update] of updates.entries()) {
    const check = manifest.papers[i];
    assert.equal(update.number, check.number);
    if (update.number > 5) continue;
    applyEdits(book[update.number - 1], update, check);
    const pdf = Buffer.from(update.pdf, "base64");
    assert.equal(digest(pdf), check.student);
    await append(pdf);
    archive.updateFile(name(update.number), pdf);
    assert.equal(digest(archive.readFile(name(update.number))), check.student);
  }

  book.splice(5);
  const stems = new Set();
  // Replace the rest with matched web, student and solution editions.
  // Source ZIP entries already exist for 6–10, later ranges are new.
  async function appendRange(folder, count) {
    const first = book.length + 1;
    const extension = path.join(root, "content", folder);
    const additional = await loadJSON(path.join(extension, "edition.json"));
    const chunks = [];
    for (let i = 1; i <= additional.parts; i++) chunks.push(await open(path.join(extension, "part-" + i + ".encrypted.json")));
    const payload = Buffer.concat(chunks);
    assert.equal(digest(payload), additional.sha256);
    const { books, pdfs } = JSON.parse(brotliDecompressSync(payload, { maxOutputLength: 48_000_000 }));
    assert.equal(books.length, count);
    assert.equal(pdfs.length, books.length);
    assert.equal(additional.papers.length, books.length);
    for (const [i, paper] of books.entries()) {
      const number = first + i;
      const expected = additional.papers[i];
      assert.equal(expected.number, number);
      assert.equal(paper.questions.length, 50);
      assert.equal(paper.keys.length, 50);
      assert.equal(digest(JSON.stringify(paper.questions.map(q => q.stem))), expected.stems);
      assert.doesNotMatch(JSON.stringify(paper), /<(?:script|iframe|foreignObject|image|object|embed|a)\b|\bon\w+\s*=|javascript:/i);
      for (const q of paper.questions) {
        assert.ok(q.stem && !stems.has(q.stem), "Duplicated new question on paper " + number);
        stems.add(q.stem);
      }
      book.push(paper);
      for (const [type, label, output] of [["student", "学生卷", combined], ["answers", "答案解析", combinedAnswers]]) {
        const file = label + "/第" + String(number).padStart(2, "0") + "卷-" + label + ".pdf";
        const pdf = Buffer.from(pdfs[i][type], "base64");
        assert.equal(digest(pdf), expected[type]);
        await append(pdf, output);
        assert.equal(Boolean(archive.getEntry(file)), number <= 10);
        if (number <= 10) archive.updateFile(file, pdf);
        else archive.addFile(file, pdf);
        assert.equal(digest(archive.readFile(file)), expected[type]);
      }
    }
  }
  await appendRange("math-final-inquiry", 5);
  await appendRange("math-final-extension", 20);
  await appendRange("math-final-sprint", 10);
  assert.equal(book.length, 40);

  // Use new inodes, even when the release was seeded from existing assets.
  async function replaceJSON(file, value) {
    await writeFile(file + ".new", JSON.stringify(value) + "\n", { flag: "wx", mode: 0o600 });
    await rename(file + ".new", file);
  }
  async function saveAsset(asset, bytes) {
    const limit = 4 * 1024 * 1024;
    asset.sha256 = digest(bytes);
    asset.parts = Math.ceil(bytes.length / limit);
    for (let i = 0; i < asset.parts; i++) {
      const part = bytes.subarray(i * limit, (i + 1) * limit);
      await replaceJSON(fileFor(asset, i), codec.encryptEnglishSixKnowledge(part.toString("base64"), recipient));
    }
  }
  await saveAsset(assessment, brotliCompressSync(Buffer.from(JSON.stringify(book))));
  await saveAsset(student, Buffer.from(await combined.save()));
  await saveAsset(answers, Buffer.from(await combinedAnswers.save()));
  await saveAsset(pack, archive.toBuffer());
  await replaceJSON(metadata, assessment);
  await replaceJSON(catalog, guides);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  assert.equal(path.dirname(appRoot), "/www/study-plan-releases", "Run only in isolated staging");
  await compileMathFinalEdition(appRoot, process.env.HOLIDAY_MATH_700_KEY?.trim(), process.argv.includes("--choices"));
}
