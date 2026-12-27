import "server-only";
import { focusPictures } from "../english-finals/pictures";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  focusTitle,
  type Book,
  type Key,
  type Lesson,
  type Corrections,
  type Question,
} from "@/lib/english-focus";

export type Exercise = Pick<Question, "stem" | "passage" | "images" | "options"> & Key;
export type Module = Omit<Lesson, "items"> & { title: string; items: Exercise[] };
const cache = new Map<string, Module>();

export function moduleFor(id: string) {
  if (!focusTitle(id)) throw new Error("Unknown English focus");
  let entry = cache.get(id);
  if (!entry) {
    entry = JSON.parse(
      readFileSync(path.join(process.cwd(), "src/server/english-focus", id + ".json"), "utf8"),
    ) as Module;
    if (entry.items.length !== 30) throw new Error("Incomplete English focus");
    if (process.env.NODE_ENV !== "development") cache.set(id, entry);
  }
  return entry;
}

export function forStudent(id: string, source: Module): Lesson {
  return {
    guide: source.guide,
    example: source.example,
    items: source.items.map(({ stem, passage, images, options, rubric, audio }, i) => ({
      stem,
      passage,
      images,
      options,
      pictures: id === "t16" ? focusPictures(options) : undefined,
      writing: !!rubric,
      media: audio ? "/api/english/focus/audio/" + id + "-" + (i + 1) + ".mp3" : undefined,
    })),
  };
}
export function feedback(source: Module, book: Book) {
  const result: Corrections = {};
  source.items.forEach(({ answers, why, ref, audio, rubric }, i) => {
    if (book[i + 1])
      result[i + 1] = {
        answers,
        why,
        ref,
        audio,
        rubric,
        similar: source.items.flatMap((q, j) => (q.ref === ref && j !== i ? [j + 1] : [])),
      };
  });
  return result;
}
