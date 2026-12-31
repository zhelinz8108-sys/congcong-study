import "server-only";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { brotliDecompressSync } from "node:zlib";
import AdmZip from "adm-zip";
import choicePrint from "@/data/math-final-choice-print.json";
import assets from "@/data/grade-six-reviews.json";
import index from "@/data/math-atlas-index.json";
import { finalExamNumber, displayExamNumber } from "@/lib/math-final-exams";
import { ReviewFileCache, reviewStream } from "./review-file-cache";
import { decryptEnglishSixKnowledge } from "./english-six-knowledge-envelope";

const root = path.join(process.cwd(), "content/grade-six-reviews");
// Fits the largest current workbook (18 MiB) with room for the listening track.
// Completed files are evicted by byte weight and expire after two idle minutes.
const files = new ReviewFileCache(24 * 1024 * 1024, 120_000);
type ReviewFile = { id: string; sha256: string; parts?: number };

function openReviewFile({ id, sha256, parts = 1 }: ReviewFile) {
  return files.read(JSON.stringify([id, sha256, parts]), async () => {
    const chunks: Buffer[] = [];
    const hash = createHash("sha256");
    let length = 0;
    for (let part = 1; part <= parts; part++) {
      const filename = (part === 1 ? id : id + "-" + part) + ".encrypted.json";
      const envelope = JSON.parse(await readFile(path.join(root, filename), "utf8"));
      const encoded = decryptEnglishSixKnowledge(envelope, process.env.HOLIDAY_MATH_700_KEY?.trim() ?? "");
      if (typeof encoded !== "string") throw new Error("Invalid grade-six review package");
      const chunk = Buffer.from(encoded, "base64");
      hash.update(chunk);
      length += chunk.length;
      chunks.push(chunk);
    }
    // Verify the complete edition before exposing even the first requested byte.
    if (hash.digest("hex") !== sha256) throw new Error("Grade-six review does not match its published edition");
    return { parts: chunks, length };
  });
}

/** Contiguous bytes are needed only by ZIP and compressed lesson readers. */
export async function readReviewFile(asset: ReviewFile): Promise<Buffer> {
  const file = await openReviewFile(asset);
  if (file.parts.length !== 1) file.parts = [Buffer.concat(file.parts, file.length)];
  return file.parts[0];
}

export const atlasPageCount = index.reduce((count, group) => count + group.titles.length, 0);
type AtlasEdition = { id: string; sha256: string; readerSha256?: string; pageCount?: number };
const atlasBooks = new Map<string, Promise<string[]>>();

function readAtlasPages(assetId: string, expectedPages?: number) {
  const cached = atlasBooks.get(assetId);
  if (cached) return cached;

  const pending = (async () => {
    const asset: AtlasEdition | undefined = assets.find(entry => entry.id === assetId);
    const count = expectedPages ?? asset?.pageCount;
    if (!asset?.readerSha256 || !count) throw new Error("Missing atlas edition");
    const bytes = await readReviewFile({ id: assetId + "-reader", sha256: asset.readerSha256 });
    const book = JSON.parse(brotliDecompressSync(bytes, { maxOutputLength: 8 * 1024 * 1024 }).toString("utf8"));
    if (book.edition !== asset.sha256 || !Array.isArray(book.pages) || book.pages.length !== count ||
        !book.pages.every((page: unknown) => typeof page === "string" && page.length > 0)) {
      throw new Error("Atlas pages do not match the downloadable edition");
    }
    return book.pages as string[];
  })().catch(error => {
    atlasBooks.delete(assetId);
    throw error;
  });
  atlasBooks.set(assetId, pending);
  return pending;
}

export function getMathAtlasPages() {
  return readAtlasPages("math", atlasPageCount);
}

export function getEnglishAtlasPages() {
  return readAtlasPages("english-atlas");
}

export function getSchoolGrammarPages() {
  return readAtlasPages("school-grammar");
}

// Reuse the ZIP index only while its verified bytes are reachable.
const archives = new WeakMap<Buffer, AdmZip>();

export function sourceAssessment() {
  const asset = (choicePrint.assets as ReviewFile[]).find(item => item.id === "math-source-assessment");
  if (!asset) throw new Error("Source paper edition missing");
  return asset;
}

export async function openReviewDownload(id: string, prior = false) {
  const current = (kind:string):ReviewFile => {
    const asset = (choicePrint.assets as ReviewFile[]).find(a=>a.id==="math-choice-print-"+kind);
    if (!asset) throw new Error("Revised print edition has not been built");
    return asset;
  };
  const asset = assets.find(entry => entry.id === id);
  if (asset) {
    const revised = !prior && /^math-final-(student|answers|pack)$/.test(id);
    const file = await openReviewFile(revised ? current(id.slice(11)) : asset);
    return {
      filename: asset.filename, type: asset.type, length: file.length,
      stream: (start: number, end: number) => reviewStream(file.parts, start, end),
    };
  }
  const match = /^math-final-(student|answers)-(\d+)$/.exec(id);
  const number = match && finalExamNumber(match[2]);
  if (!match || !number || (prior && number > 40)) return null;

  if (!prior && number>=7) {
    const paper=(choicePrint.papers as {number:number;files:Record<string,ReviewFile>}[]).find(p=>p.number===number);
    const asset=paper?.files[match[1]];
    if (!asset) throw new Error("Missing individual revised print edition");
    const file=await openReviewFile(asset);
    return { filename:`第${String(displayExamNumber(number)).padStart(2,"0")}卷-${match[1]==="student"?"学生卷":"答案解析"}.pdf`,
      type:"application/pdf",length:file.length,stream:(start:number,end:number)=>reviewStream(file.parts,start,end)};
  }
  // Serve the original individual PDFs directly from the verified print bundle.
  const bundle = assets.find(asset => asset.id === "math-final-pack");
  if (!bundle) throw new Error("Missing final exam print bundle");
  const label = match[1] === "student" ? "学生卷" : "答案解析";
  const filename = `第${String(number).padStart(2, "0")}卷-${label}.pdf`;
  const source = await readReviewFile(bundle);
  let archive = archives.get(source);
  if (!archive) {
    archive = new AdmZip(source);
    archives.set(source, archive);
  }
  const entry = archive.getEntry(`${label}/${filename}`);
  if (!entry || entry.isDirectory) throw new Error("Missing PDF in final exam print bundle");
  // The verified ZIP directory contains the uncompressed size. HEAD and
  // unsatisfiable ranges do not need to inflate the PDF.
  return {
    filename, type: "application/pdf", length: entry.header.size,
    stream: (start: number, end: number) => reviewStream([entry.getData()], start, end),
  };
}
