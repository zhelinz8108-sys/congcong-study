export const topics = [
  "百分数",
  "圆柱和圆锥",
  "用字母表示数量关系（二）",
  "正比",
  "数与代数",
  "图形与几何",
  "统计与概率",
];
export const guides = [
  "比率与扇形图 · 增减变化 · 储蓄与纳税",
  "展开图与用料 · 体积与容积 · 切割与排水",
  "化简与反求 · 图形规律 · 和的奇偶性",
  "不变的比值 · 描点与预测 · 珍贵的水资源",
  "数与运算 · 比和比例 · 数量关系与应用策略",
  "平面和立体 · 运动与位置 · 校园平面图",
  "选择统计图 · 平均数与可能性 · 营养午餐",
];
export const topicNumber = (n: number) =>
  n <= 4 ? "第" + "一二三四"[n - 1] + "单元" : "总复习 · " + "一二三"[n - 5];
export const levels = ["基础起步", "巩固提高", "综合应用", "拓展挑战 · 选做"];
export const levelAt = (n: number) =>
  n <= 30 ? 0 : n <= 60 ? 1 : n <= 85 ? 2 : 3;
export const labels = {
  practice: "章节专项训练",
  midterm: "期中模拟卷",
  final: "期末模拟卷",
};
export type Series = keyof typeof labels;
export const sections = [
  "选择题",
  "填空题",
  "综合探究",
  "计算与方程",
  "读图与作图",
  "解决问题",
];
export function scope(s: Series, n: number) {
  if (s === "practice") return topics[n - 1];
  if (s === "midterm")
    return n <= 6
      ? "第 1–2 单元 · 至圆柱和圆锥"
      : n <= 12
        ? "第 1–3 单元 · 至字母表示数量关系"
        : "第 1–4 单元 · 至正比";
  return (
    (n <= 10 ? "常规期末" : n <= 15 ? "综合提高" : "毕业冲刺") +
    " · 全册及小学总复习"
  );
}
export function validSeries(s: string): s is Series {
  return Object.hasOwn(labels, s);
}
export function validIndex(s: Series, v: string) {
  return /^[1-9]\d?$/.test(v) && +v <= (s === "practice" ? 7 : 20);
}
export type LowerRecord = {
  series: Series;
  book: number;
  item: number;
  score: number | null;
  answered: number;
};
export const prefix = (s: Series, n: number) =>
  s === "practice"
    ? topicNumber(n) + "　" + topics[n - 1]
    : labels[s] + " · 第 " + n + " 卷";
