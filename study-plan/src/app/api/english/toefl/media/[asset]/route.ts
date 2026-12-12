import { mediaHandler } from "@/server/media-response";
import { toeflAsset } from "@/server/toefl-listening";

export const runtime = "nodejs";

const serve = mediaHandler((asset, request) => {
  const entry = toeflAsset(asset);
  if (!entry) return null;
  const download = request.nextUrl.searchParams.get("download") === "1";
  return { ...entry, downloadName: download ? "toefl-6-6-" + entry.filename : undefined };
});

export { serve as GET, serve as HEAD };
