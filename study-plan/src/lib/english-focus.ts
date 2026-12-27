export const focusTypes = [
  "语音辨析",
  "单项选择",
  "词形适当形式填空",
  "首字母填空",
  "英汉互译",
  "句型转换",
  "单句改错",
  "连词成句",
  "完成句子",
  "补全对话",
  "完形填空",
  "阅读理解",
  "任务型阅读",
  "看图写话",
  "英语作文",
  "听力理解与信息填记",
];
export const focusTopics = [
  "一般现在时",
  "现在进行时",
  "一般过去时",
  "一般将来时",
  "四种时态混合辨析",
  "规则动词过去式",
  "不规则动词过去式",
  "be 动词与实义动词",
  "did 与 didn’t 后的动词还原",
  "时间标志词与时态判断",
  "名词单复数与不可数名词",
  "人称代词与物主代词",
  "形容词与副词",
  "冠词 a、an、the",
  "介词 in、on、at",
  "基数词与序数词",
  "年份、月份、日期和时间",
  "第三人称单数",
  "情态动词",
  "动词后接 doing 还是 to do",
  "陈述句变否定句",
  "一般疑问句与简答",
  "特殊疑问句与划线提问",
  "There be 句型与时态",
  "祈使句及否定形式",
  "What 与 How 感叹句",
  "同义句转换",
  "并列句与连接词",
  "核心词汇辨析",
  "固定短语搭配",
  "易混淆动词与近义词",
  "高频易错句型",
];
export const bands = ["基础巩固", "易错提升", "综合拔高"];
export const idFor = (type: "k" | "t", n: number) => type + String(n).padStart(2, "0");
export const focusList = [
  ...focusTypes.map((title, i) => ({ title, id: idFor("t", i + 1) })),
  ...focusTopics.map((title, i) => ({ title, id: idFor("k", i + 1) })),
];
export const focusTitle = (id: string) => focusList.find((x) => x.id === id)?.title;
export type Question = {
  stem: string;
  options?: string[];
  passage?: string;
  images?: string[];
  media?: string;
  pictures?: string[];
  writing: boolean;
};
export type Lesson = { guide: string[]; example: string; items: Question[] };
export type Key = {
  similar?: number[];
  answers: string[];
  why: string;
  ref: string;
  audio?: string;
  rubric?: string[];
};
export type Answer = { input: string; right: boolean | null; at: number; checks?: boolean[] };
export type History = {
  first: Answer;
  last: Answer;
  count: number;
  missed: boolean;
  due?: number;
  step?: 1 | 2;
};
export type Book = Record<number, History>;
export type Corrections = Record<number, Key>;
export type Entry = { id: number; version: number; input: string; checks?: boolean[] };
export const dayOf = (now: number = Date.now()) => Math.floor((now + 8 * 3600000) / 86400000);
export const percent = (n: number, total: number) => (total ? Math.round((n * 100) / total) + "%" : "—");
export const sequence = (i: number) => Array.from({ length: 10 }, (_, j) => i * 10 + j + 1);

export function stats(book: Book, day: number) {
  const ids = Object.keys(book)
    .map(Number)
    .sort((a, b) => a - b);
  const graded = ids.filter((i) => book[i].last.right !== null);
  const correct = graded.filter((i) => book[i].last.right).length;
  const first = ids.filter((i) => book[i].first.right);
  const groups = bands.map((_, i) => {
    const done = sequence(i).filter((j) => graded.includes(j));
    const good = done.filter((j) => book[j].last.right).length;
    return { done: done.length, good, passed: good === 10 };
  });
  const due = ids.filter((i) => (book[i].due ?? Infinity) <= day && book[i].last.right !== null);
  const pending = ids.filter((i) => book[i].last.right === null);
  const missed = ids.filter((i) => book[i].missed);
  const mistakes = graded.filter((i) => book[i].last.right === false);
  const weak = graded.length >= 5 && correct / graded.length < 0.85;
  const mastered =
    !mistakes.length && !pending.length && groups[1].passed && (groups[0].passed || groups[2].passed);
  return {
    done: graded.length,
    correct,
    first: first.length,
    firstCount: ids.filter((i) => book[i].first.right !== null).length,
    due,
    pending,
    missed,
    mistakes,
    groups,
    weak,
    mastered,
    scheduled: ids.filter((i) => book[i].due).length,
  };
}
export type Summary = ReturnType<typeof stats>;

// Named grammar points take precedence over the broader vocabulary/reading categories.
const grammar: Record<string, string> = {};
for (const [id, refs] of Object.entries({
  k01: "8.22 8.29",
  k02: "8.24",
  k03: "2.32 2.33 3.40 3.42 3.44 3.45 4.50 8.27",
  k04: "5.19 5.20 5.21 5.22 5.24 5.25 6.24 6.26",
  k05: "1.30 3.46 3.54 5.23 6.25 7.21 7.23 8.21 8.43",
  k06: "1.31 8.26",
  k07: "1.32 1.33 1.34 1.35 2.31 3.43 4.37 4.38 4.40 7.22",
  k08: "1.28 1.36 2.34 3.27",
  k09: "1.38 2.35 2.36 2.38 3.41",
  k10: "1.41 2.30 8.25",
  k11: "2.20 3.10 6.08 6.15 7.01 7.03",
  k12: "1.47 2.08 3.56 4.33 6.11 7.36",
  k13: "1.23 2.27 3.20 4.51 5.29 5.30 6.21",
  k14: "2.02 6.09 6.35",
  k15: "1.40 3.29 4.27 4.28",
  k16: "4.01 4.19 4.20 4.21 4.22 4.23 4.24 4.29 4.48",
  k17: "3.28 3.30 3.31 4.08 4.09 4.10 4.11 4.12 4.13 4.14 4.15 4.25 4.26 6.36",
  k18: "2.25",
  k19: "2.26 5.26 8.30",
  k20: "1.10 1.12 1.17 1.18 1.19 1.20 3.18 3.19 3.22 5.31 6.33",
  k22: "1.37 2.37 5.27 6.23 6.29 8.28",
  k23: "1.39 2.39 3.32 3.33 3.34 3.35 3.36 3.37 3.38 5.28 6.30 6.31 6.32 8.35 8.36",
  k24: "1.29 7.20",
  k25: "1.13 3.21 5.33 6.27 6.41 7.35",
  k26: "6.34 7.24 7.25 7.26 7.27 7.28 7.29",
  k28: "3.39 6.28 8.31",
  k31: "1.15 2.05 2.17 2.23 3.03 3.26 4.34 5.11 5.12 6.02 7.05",
  t01: "1.42 1.43 1.44 1.45 2.40 2.41 2.42 3.47 3.48 3.50 4.47 5.37 5.38 6.39 6.40 7.30 7.31 8.32 8.33 8.34",
}))
  for (const ref of refs.split(" ")) grammar[ref] = id;

export function examTargets(paper: number, n: number, ref: string, category: string, stem: string) {
  const form =
    paper <= 10
      ? n <= 20
        ? 16
        : n <= 23
          ? 1
          : n <= 30
            ? 2
            : n <= 35
              ? 3
              : n <= 40
                ? 9
                : n <= 45
                  ? 4
                  : n <= 50
                    ? 10
                    : n <= 55
                      ? 11
                      : n <= 65
                        ? 12
                        : n <= 70
                          ? 13
                          : 15
      : n <= 5
        ? 2
        : n <= 10
          ? 6
          : n <= 15
            ? 3
            : n <= 20
              ? paper >= 31
                ? 7
                : 3
              : n <= 25
                ? paper >= 31
                  ? 13
                  : 3
                : n <= 30
                  ? paper >= 31
                    ? 10
                    : 9
                  : n <= 35
                    ? 11
                    : 12;
  const rule = /改[成为]否定句/.test(stem)
    ? "k21"
    : /同义句|保持原意|保留原意/.test(stem)
      ? "k27"
      : grammar[ref];
  const topic =
    rule ?? ({ 搭配: "k30", 词汇: "k29", 语音: "t01", 交际: "t10", 读写: "t12" }[category] || "k32");
  return [...new Set([idFor("t", form), topic])];
}
