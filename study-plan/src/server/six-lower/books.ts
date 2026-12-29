import "server-only";
import type { Series } from "@/lib/six-lower";
import type { ExamPaper } from "../math-final-grading";
import { recipes } from "./recipes";
import { present } from "./items";
import edition from "./edition.json";

export function skills(topic: number) {
  return edition.practice[topic - 1].map(([t, j]) => recipes[t][j].name);
}
export function getBook(series: Series, book: number, item = 0): ExamPaper {
  const indices = edition[series][book - 1];
  const entries = series === "practice" ? [indices[item - 1]] : indices;
  const rows = entries.map(([t, j, k], idx) => {
    const task = recipes[t][j].make(k);
    const choice =
      series !== "practice"
        ? idx < 12
        : item % 4 === 1 &&
          task.parts.length === 1 &&
          task.parts[0].kind === "number" &&
          !task.parts[0].v.startsWith("-");
    return present(
      task,
      series === "practice" ? item : idx + 1,
      choice,
      100003 * book + idx * 7351 + k * 17737 + j * 97,
    );
  });
  return {
    questions: rows.map((v) => v.question),
    keys: rows.map((v) => v.key),
  };
}
