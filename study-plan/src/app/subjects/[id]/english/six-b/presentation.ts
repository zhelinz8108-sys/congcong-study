export const prompts = [
  "这么小的老鼠，能怎样帮助狮子？", "哪些习惯让房间保持整洁？",
  "午餐盘里有哪些食物？怎样说它们的数量？", "这两个孩子为什么停在路边？",
  "用 be going to 说说聚会的安排。", "怎样向朋友介绍澳大利亚？",
  "她打算去哪儿？去多久？", "你长大以后想做什么？",
];

// The two projects revisit habits and travel from Units 2 and 7.
export function lessonImage(number: number) {
  const scene = number === 9 ? 2 : number === 10 ? 7 : number;
  return `/english-knowledge/${scene === 1 ? "lion" : "spring-" + scene}.webp`;
}
