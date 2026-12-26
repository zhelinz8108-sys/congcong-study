import "server-only";
import { type Attempt, type Check, type Problem, type Prompt, type Track, letters } from "@/lib/math-thinking";
import { fieldCorrect } from "@/server/math-final-grading";
import { open } from "./open";
import { reason } from "./reason";
import { geometry } from "./geometry";
import { transfer } from "./transfer";
import { traps } from "./traps";

export const bank: Record<Track, Problem[]> = { open, reason, geometry, transfer, traps };
export function prompt({ title, stem, hint, fields, figure, accept }: Problem): Prompt {
  return {
    title,
    stem,
    hint,
    figure,
    wholeNumbers: !!accept,
    fields: fields.map(({ kind, label, unit, options }) => ({ kind, label, unit, options })),
  };
}
export class ResponseError extends Error {}

export function readValues(p: Problem, input: unknown) {
  if (!Array.isArray(input) || input.length !== p.fields.length) throw new ResponseError("请完成每一问。");
  return p.fields.map((field, i) => {
    const raw: unknown = input[i];
    if (
      typeof raw !== "string" ||
      !raw.trim() ||
      raw.length > (field.kind === "open" ? 1000 : 100) ||
      raw.includes("\0")
    )
      throw new ResponseError("请检查第 " + (i + 1) + " 项的内容和长度。");
    if (field.kind === "open") return raw.trim();
    const v = raw.normalize("NFKC").trim().replace(/∶/g, ":");
    if (field.options) {
      const picked = v.split(",");
      if (
        picked.some((c) => c.length !== 1 || !letters.slice(0, field.options!.length).includes(c)) ||
        (field.kind !== "multi" && picked.length !== 1) ||
        new Set(picked).size !== picked.length
      )
        throw new ResponseError("请重新选择有效选项。");
      return picked.sort().join(",");
    }
    if (field.kind === "point" && !/^(?:\(\s*\d+\s*[,、]\s*\d+\s*\)|\d+\s*[,、]\s*\d+)$/.test(v))
      throw new ResponseError("数对请按（列，行）填写。");
    if (field.kind === "simplestRatio" && !/^\d+\s*:\s*\d+$/.test(v))
      throw new ResponseError("请用整数比作答，例如 2∶3。");
    if (field.kind === "binary" && !/^[01]+$/.test(v)) throw new ResponseError("二进制数中只写 0 和 1。");
    const unit = field.unit?.normalize("NFKC");
    const suffix = unit === "°" && v.endsWith("度") ? "度" : unit;
    const value = suffix && v.endsWith(suffix) ? v.slice(0, -suffix.length).trim() : v;
    if (p.accept && !/^\d{1,5}$/.test(value)) throw new ResponseError("第 " + (i + 1) + " 项请填写非负整数。");
    if (
      (!field.kind || field.kind === "number") &&
      !/^[+−-]?(?:\d+(?:\.\d*)?|\.\d+|(?:\d+(?:\s*又\s*|\s+))?\d+\s*[/⁄∕]\s*[1-9]\d*)$/.test(value)
    )
      throw new ResponseError("第 " + (i + 1) + " 项请填数值，分数可写成 3/4，单位已标出。");
    return value;
  });
}

export function evaluate(
  p: Problem,
  values: string[],
  first: string[],
  revision: number,
  self: Check | null,
): Attempt {
  const fits = p.accept?.(values);
  const checks = p.fields.map((field, id) => {
    if (field.kind === "open") return null;
    return (
      fits ??
      fieldCorrect(
        { id: String(id), label: field.label, kind: field.kind ?? "number", unit: field.unit },
        values[id],
        field.answer,
      )
    );
  });
  const outcome = checks.includes(false) ? "review" : checks.includes(null) ? (self ?? "pending") : "right";
  const answers = p.fields.map(({ answer, options, unit }) =>
    options
      ? answer
          .split(",")
          .map((a) => a + "．" + options[letters.indexOf(a)])
          .join("、")
      : answer + (unit ?? ""),
  );
  return {
    values,
    first,
    revision,
    self,
    outcome,
    mark: {
      checks,
      answers,
      steps: p.steps,
      trap: p.trap,
      solutionFigure: p.solutionFigure,
      rubric: p.rubric,
      example: !!p.accept,
    },
  };
}
