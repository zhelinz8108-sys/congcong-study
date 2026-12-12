import path from "node:path";
import data from "@/data/toefl-temp-audio.json";
import { mediaHandler } from "@/server/media-response";

export const runtime = "nodejs";

const clips = new Map(data.clips.map(clip => [clip.id, clip.filename]));
const serve = mediaHandler(asset => {
  const filename = clips.get(asset);
  if (!filename) return null;
  return { file: path.join(process.cwd(), "content/toefl-temp/audio", filename), type: "audio/mpeg" };
}, "Media unavailable");

export { serve as GET, serve as HEAD };
