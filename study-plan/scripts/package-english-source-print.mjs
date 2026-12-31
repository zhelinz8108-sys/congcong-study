// Run after build-source-english.py with the private PDF folder and the public
// recipient PEM. An optional second public key can seal the same ZIP for QA.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import AdmZip from "adm-zip";
import { PDFDocument } from "pdf-lib";
import { appRoot, loadHolidayTestModule } from "./holiday-math-test-utils.mjs";

const [folder, publicKey, localKey, testFolder] = process.argv.slice(2);
if (!folder || !publicKey || !!localKey !== !!testFolder) {
  throw new Error("Usage: package-english-source-print.mjs PDF_FOLDER PUBLIC_PEM [TEST_PUBLIC_PEM TEST_FOLDER]");
}
const { encryptEnglishSixKnowledge } = await loadHolidayTestModule("src/server/english-six-knowledge-envelope.ts");
const id = "english-source-print";
const zip = new AdmZip();
async function add(name) {
  const file = "written-" + name + ".pdf";
  const data = await readFile(path.join(folder, file));
  const pdf = await PDFDocument.load(data);
  for (const page of pdf.getPages()) {
    assert.ok(Math.abs(page.getWidth() - 595.28) < 1 && Math.abs(page.getHeight() - 841.89) < 1);
  }
  const entry = zip.addFile(file, data);
  entry.header.time = new Date(2000, 0, 1);
  return pdf.getPageCount();
}
let pages = 0;
for (let i = 41; i <= 55; i++) {
  const count = await add(i);
  assert.ok(count > 0 && count % 2 === 0);
  pages += count;
}
assert.equal(await add("source-student"), pages);
assert.ok(await add("source-answers") >= 15);
const bytes = zip.toBuffer();
const metadata = { id, sha256: createHash("sha256").update(bytes).digest("hex") };
const json = data => JSON.stringify(data) + "\n";
async function seal(keyPath, dest) {
  const envelope = encryptEnglishSixKnowledge(bytes.toString("base64"), await readFile(keyPath, "utf8"));
  await mkdir(dest, { recursive: true });
  await writeFile(path.join(dest, id + ".encrypted.json"), json(envelope));
}
const output = path.join(appRoot, "content/grade-six-reviews");
if (localKey) {
  assert.notEqual(path.resolve(testFolder), output);
  await seal(localKey, testFolder);
}
await seal(publicKey, output);
await writeFile(path.join(appRoot, "src/data/" + id + ".json"), json(metadata));
console.log("Verified and sealed 17 A4 exam PDFs (%d student pages, %d archive bytes).", pages, bytes.length);
