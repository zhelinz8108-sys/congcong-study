import { NextRequest, NextResponse } from "next/server";
import { familyAccessDenied } from "@/server/media-response";
import { unsafeSubmissionOrigin } from "@/server/submission-request";
import { receiveUpload, UploadError } from "@/server/receive-upload";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function getFileType(mime: string): string {
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  if (mime === "application/pdf") return "pdf";
  return "other";
}

export async function POST(request: NextRequest) {
  const denied = familyAccessDenied(request);
  if (denied) return denied;
  if (unsafeSubmissionOrigin(request)) {
    return NextResponse.json({ error: "请求来源不正确" }, { status: 403 });
  }
  try {
    const { url, mime, name } = await receiveUpload(request);
    return NextResponse.json({ file_path: url, file_type: getFileType(mime), original_name: name });
  } catch (error) {
    if (error instanceof UploadError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "文件保存失败，请稍后再试" }, { status: 500 });
  }
}
