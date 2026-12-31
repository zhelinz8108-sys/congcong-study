import path from "node:path";
import AdmZip from "adm-zip";
import type { NextRequest } from "next/server";
import sourcePrint from "@/data/english-source-print.json";
import { displayNumber } from "@/lib/english-finals";
import { byteResponse } from "@/server/byte-response";
import { readReviewFile } from "@/server/grade-six-reviews";
import { familyAccessDenied, mediaHandler } from "@/server/media-response";
import { reviewStream } from "@/server/review-file-cache";

export const runtime = "nodejs";
const legacy = mediaHandler((asset, request) => {
  if (/^written-(?:(?:(?:advanced|sprint)-)?(?:student|answers)|1[1-9]|[23][0-9]|40)\.pdf$/.test(asset)) return {
    file: path.join(process.cwd(), "content/english-finals", asset),
    type: "application/pdf", downloadName: "english-finals-" + asset,
  };
  if (asset === "student.pdf") return {
    file: path.join(process.cwd(), "content/english-finals/student.pdf"),
    type: "application/pdf", downloadName: "english-finals-student.pdf",
  };
  if (!/^(?:[1-9]|10)\.mp3$/.test(asset)) return null;
  return {
    file: path.join(process.cwd(), "content/english-finals/audio", asset), type: "audio/mpeg",
    downloadName: request.nextUrl.searchParams.has("download") ? "english-final-" + asset : undefined,
  };
});

async function serve(request: NextRequest, context: { params: Promise<{ asset: string }> }) {
  const { asset } = await context.params;
  const match = /^written-(?:source-(student|answers)|(4[1-9]|5[0-5]))\.pdf$/.exec(asset);
  if (!match) return legacy(request, context);
  const denied = familyAccessDenied(request);
  if (denied) return denied;

  // The source booklets share one verified, private archive. Preserve the
  // stable route IDs while naming each download after its visible number.
  const headers = new Headers({ "Cache-Control": "private, no-store", Vary: "Cookie" });
  try {
    const archive = new AdmZip(await readReviewFile(sourcePrint));
    const entry = archive.getEntry(asset);
    if (!entry || entry.isDirectory) throw new Error("Missing source booklet");
    const label = match[1] || String(displayNumber(Number(match[2]))).padStart(2, "0");
    headers.set("Content-Type", "application/pdf");
    headers.set("Content-Disposition", `attachment; filename="english-finals-source-${label}.pdf"`);
    return byteResponse(request, entry.header.size, headers,
      (start, end) => reviewStream([entry.getData()], start, end));
  } catch {
    return new Response(null, { status: 503, headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } });
  }
}
export { serve as GET, serve as HEAD };
