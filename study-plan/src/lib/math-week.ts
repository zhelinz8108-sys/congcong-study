import { needsWork, type History, type Track, getTrack } from "./math-thinking";

export const week = [
  {
    id: "day1",
    title: "读准题意，写对答案",
    task: "圈出所求量，分清“增加了”和“增加到”。判断后用算式或反例说明理由。",
    check: "把答案连同单位读一遍，检查它能不能直接回答问题。",
  },
  {
    id: "day2",
    title: "分段计费与最优方案",
    task: "分清固定费和每一档的单价，比较合并、拆分以及不同方案的总价。",
    check: "每笔费用单独列一行。选出便宜的方案后，再看还要不要算差价。",
  },
  {
    id: "day3",
    title: "圆与组合图形",
    task: "沿图找边界，标出直径和半径，再求周长、面积或能放下的最大圆。",
    check: "指一指图中要算的部分，核对长度和面积的单位。",
  },
  {
    id: "day4",
    title: "行程、相遇与单位换算",
    task: "在路线上标出出发和相遇的时刻，分清独自行驶与共同行驶的时间。",
    check: "速度按小时给出时，先把分钟换成小时。用两人走的路程反推总路程。",
  },
  {
    id: "day5",
    title: "比例尺、方向与位置",
    task: "从起点走方格，换观测点看方向，分清走过的路程和终点的位置。",
    check: "说出从哪里看、朝哪边走。换算图上距离时，先把长度单位统一。",
  },
  {
    id: "day6",
    title: "多步骤综合应用",
    task: "把复杂条件拆成几个小问题，画图列式，再用结果检验方案是否可行。",
    check: "给每一步的结果起个名字。再读最后一句，检查有没有漏掉一问。",
  },
  {
    id: "day7",
    title: "模拟四前的综合复测",
    task: "独立完成 10 道新题，检验五项能力。做完看首次表现，再回到对应的专项订正。",
    check: "先独立作答，遇到难题可以先跳过。复测与模拟四整卷分别保存。",
  },
] as const;
export type Day = (typeof week)[number];
export type Lesson = Track | Day["id"];
export const getDay = (id: unknown) => week.find((d) => d.id === id);
export const getLesson = (id: unknown) => getTrack(id) ?? getDay(id);
export const dailyMinutes = 35;
export function phase(index: number) {
  return index < 2 ? "热身" : index < 7 ? "重点练习" : "综合挑战";
}
export function dayProgress(rows: History, total: number) {
  const attempts = Object.values(rows);
  const revisit = attempts.filter((r) => needsWork(r.outcome)).length;
  const next = Array.from({ length: total }, (_, i) => i).find((i) => !rows[i]);
  const firstReview = Object.keys(rows)
    .map(Number)
    .find((i) => needsWork(rows[i].outcome));
  return { count: attempts.length, revisit, next, firstReview, start: next ?? firstReview ?? 0 };
}

// Each skill is checked twice in the independent test. Only objective items
// are used here, so comparing first and latest results needs no self-rating.
export const skills = [
  { name: "审题与作答", items: [0, 2] },
  { name: "判断与验证", items: [1, 4] },
  { name: "圆与组合图形", items: [3, 8] },
  { name: "单位与位置", items: [5, 6] },
  { name: "多步骤应用", items: [7, 9] },
] as const;

// Match each missed test question to one earlier lesson and a specific example.
export const revisitExamples = [
  [1, 1],
  [1, 9],
  [1, 8],
  [3, 3],
  [6, 7],
  [5, 4],
  [4, 2],
  [2, 8],
  [3, 9],
  [6, 10],
] as const;
