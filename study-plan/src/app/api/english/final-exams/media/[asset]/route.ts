import path from "node:path";
import { mediaHandler } from "@/server/media-response";

export const runtime = "nodejs";
const serve = mediaHandler((asset, request) => {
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
export { serve as GET, serve as HEAD };
