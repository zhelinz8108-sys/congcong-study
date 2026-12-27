import path from "node:path";
import { mediaHandler } from "@/server/media-response";

const serve = mediaHandler((asset) =>
  /^(t01|t16)-([1-9]|[12]\d|30)\.mp3$/.test(asset)
    ? { file: path.join(process.cwd(), "content/english-focus/audio", asset), type: "audio/mpeg" }
    : null,
);
export { serve as GET, serve as HEAD };
