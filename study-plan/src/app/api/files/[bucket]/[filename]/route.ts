import type { NextRequest } from "next/server";
import { familyAccessDenied, fileResponse } from "@/server/media-response";
import path from "node:path";
import { getStorageFilePath } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const contentTypes: Record<string, string> = {
  ".avif": "image/avif",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".gif": "image/gif",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".mp3": "audio/mpeg",
  ".mp4": "video/mp4",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".wav": "audio/wav",
  ".webm": "video/webm",
  ".webp": "image/webp",
  ".xls": "application/vnd.ms-excel",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

async function serve(
  request: NextRequest,
  context: { params: Promise<{ bucket: string; filename: string }> },
) {
  const denied = familyAccessDenied(request);
  if (denied) return denied;
  const { bucket, filename } = await context.params;
  const headers = new Headers({ "Cache-Control": "private, no-store", Vary: "Cookie" });
  try {
    const file = getStorageFilePath(bucket, filename);
    const extension = path.extname(file).toLowerCase();
    headers.set("Content-Type", contentTypes[extension] ?? "application/octet-stream");
    if (extension === ".svg") {
      headers.set("Content-Security-Policy", "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:");
    }
    return await fileResponse(request, file, headers, true);
  } catch {
    const init = { status: 404, headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } };
    return request.method === "HEAD" ? new Response(null, init) : Response.json({ error: "文件不存在" }, init);
  }
}

export { serve as GET, serve as HEAD };
