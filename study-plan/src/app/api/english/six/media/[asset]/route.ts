import { englishSixAsset } from "@/server/english-six";
import { mediaHandler } from "@/server/media-response";

export const runtime = "nodejs";

const types: Record<string, string> = {
  ".mp3": "audio/mpeg", ".wav": "audio/wav", ".mp4": "video/mp4",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".gif": "image/gif", ".webp": "image/webp",
};

const serve = mediaHandler(asset => {
  const entry = englishSixAsset(asset);
  if (!entry) return null;
  const type = types[entry.extension];
  return {
    file: entry.file,
    type: type ?? "application/octet-stream",
    downloadName: type ? undefined : "resource" + entry.extension,
  };
});

export { serve as GET, serve as HEAD };
