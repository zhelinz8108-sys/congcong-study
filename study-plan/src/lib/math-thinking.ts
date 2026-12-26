export const tracks = [
  {
    id: "open",
    title: "开放性题目",
    description: "一题多解、列举可能、设计可行方案",
    sample: "同样的周长，怎样围出不同的面积？",
  },
  {
    id: "reason",
    title: "数学说理",
    description: "辨别对错、找出漏洞、举反例说明",
    sample: "找到了三个例子，够不够证明总是成立？",
  },
  {
    id: "geometry",
    title: "几何综合",
    description: "补辅助线、等积转化、计算阴影面积",
    sample: "哪些部分能剪下平移，拼成学过的图形？",
  },
  {
    id: "transfer",
    title: "知识迁移",
    description: "读懂新定义，把陌生规则转成算式",
    sample: "先拿简单的数试一试，哪一步可以反过来算？",
  },
  {
    id: "traps",
    title: "易错陷阱",
    description: "辨认单位“1”、补全隐含条件、排除干扰",
    sample: "题目里给的数，是每一个都用得上吗？",
  },
] as const;
export type Track = (typeof tracks)[number]["id"];
export function getTrack(id: unknown) {
  return tracks.find((t) => t.id === id);
}
export const levels = ["入门", "进阶", "挑战"];
export function levelAt(index: number) {
  return index < 6 ? 0 : index < 14 ? 1 : 2;
}
export type Field = {
  label: string;
  kind?: "number" | "simplestRatio" | "point" | "choice" | "multi" | "binary" | "open";
  options?: string[];
  unit?: string;
  answer: string;
};
export type Problem = {
  title: string;
  stem: string;
  fields: Field[];
  figure?: string;
  hint: string;
  steps: string[];
  trap: string;
  solutionFigure?: string;
  rubric?: string[];
  // Some construction problems have a whole family of valid examples.
  accept?: (values: string[]) => boolean;
};
export type Prompt = Pick<Problem, "title" | "stem" | "figure" | "hint"> & {
  fields: Omit<Field, "answer">[];
  wholeNumbers: boolean;
};
export type Check = "mastered" | "review";
export type Mark = Pick<Problem, "steps" | "trap" | "rubric" | "solutionFigure"> & {
  answers: string[];
  checks: (boolean | null)[];
  example: boolean;
};
export type Outcome = "right" | "review" | "pending" | "mastered";
export type Attempt = {
  values: string[];
  revision: number;
  first: string[];
  self: Check | null;
  mark: Mark;
  outcome: Outcome;
};
export type History = Record<number, Attempt>;
export function needsWork(outcome?: Outcome) {
  return outcome === "pending" || outcome === "review";
}
export const statusText = { right: "答对", review: "再练", pending: "待自评", mastered: "已自评掌握" };
export const letters = "ABCDEFGH";
