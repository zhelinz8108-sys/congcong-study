import path from "node:path";
import type { NextRequest } from "next/server";
import { FAMILY_ACCESS_COOKIE, STUDENT_PROFILE_COOKIE, parseStudentProfileCookie, verifyFamilyAccessToken } from "@/lib/family-access";
import { openReviewDownload } from "@/server/grade-six-reviews";
import { examSummary, mayDownloadExam } from "@/server/math-final-exams";
import { byteResponse } from "@/server/byte-response";

export const runtime = "nodejs";

type Context = { params: Promise<{ asset: string }> };

async function serve(request: NextRequest, context: Context) {
  const headers = new Headers({ "Cache-Control": "private, no-cache", Vary: "Cookie" });
  if (!verifyFamilyAccessToken(request.cookies.get(FAMILY_ACCESS_COOKIE)?.value).allowed) {
    return new Response(null, { status: 401, headers });
  }
  const { asset: id } = await context.params;
  const prior = request.nextUrl.searchParams.get("edition") === "4";
  if (/^math-final-(?:answers(?:-\d+)?|pack)$/.test(id)) {
    headers.set("Cache-Control", "private, no-store");
    const student = parseStudentProfileCookie(request.cookies.get(STUDENT_PROFILE_COOKIE)?.value).id;
    if (!mayDownloadExam(id, await examSummary(student,false,false,prior ? 4 : 5),prior)) return new Response(null, { status: 403, headers });
  }
  const asset = await openReviewDownload(id, prior);
  if (!asset) return new Response(null, { status: 404, headers });

  const disposition = request.nextUrl.searchParams.get("download") === "1" ? "attachment" : "inline";
  headers.set("Content-Disposition", `${disposition}; filename="grade-six-${id}${path.extname(asset.filename)}"; filename*=UTF-8''${encodeURIComponent(asset.filename)}`);
  headers.set("Content-Type", asset.type);
  return byteResponse(request, asset.length, headers, asset.stream);
}

export { serve as GET, serve as HEAD };
