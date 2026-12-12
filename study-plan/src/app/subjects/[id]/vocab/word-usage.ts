import type { Word } from "@/lib/types";
import { COMMON_USAGE_EXAMPLES, FUNCTION_USAGE_EXAMPLES, PRONOUN_USAGE_EXAMPLES, type WordUsageExample } from "./examples";

const CHINESE_POS_WORDS = new Set([
  "名",
  "动",
  "形",
  "副",
  "介",
  "连",
  "代",
  "数",
  "冠",
  "叹",
  "助",
  "名词",
  "动词",
  "形容词",
  "副词",
  "介词",
  "连词",
  "代词",
  "数词",
  "冠词",
  "叹词",
  "助动词",
]);

export function cleanMeaning(meaning: string | null | undefined): string {
  const text = (meaning ?? "")
    .replace(/\([^()\u4e00-\u9fff]*\)/g, " ")
    .replace(/\b(?:vt|vi|adj|adv|prep|pron|conj|aux|num|art|interj|modal|n|v|a|ad)\.?\b/gi, " ")
    .replace(/[\/]+/g, " ")
    .replace(/[；;，,、]+/g, "，")
    .replace(/\s+/g, " ")
    .trim();

  const seen = new Set<string>();
  const parts = text
    .split(/[，\s]+/)
    .map((part) => part.replace(/^[.。:：;；,，、\s]+|[.。:：;；,，、\s]+$/g, ""))
    .filter((part) => part && !CHINESE_POS_WORDS.has(part))
    .filter((part) => {
      if (seen.has(part)) return false;
      seen.add(part);
      return true;
    });

  return parts.join("，");
}

type VocabularyBand = "primary" | "junior" | "senior";
type WordKind = "noun" | "verb" | "adj" | "adv" | "prep" | "conj";

export interface SentenceInfo {
  english: string;
  chinese: string;
}

function getVocabularyBand(groupName?: string): VocabularyBand {
  const name = (groupName ?? "").toLowerCase();
  if (/高中|7000|senior|high/.test(name)) return "senior";
  if (/初中|2000|junior|middle/.test(name)) return "junior";
  return "primary";
}

function getWordKind(meaning: string | null | undefined, mainMeaning: string): WordKind {
  const raw = meaning ?? "";
  if (/\b(?:prep)\.?\b|介词|介\b/i.test(raw)) return "prep";
  if (/\b(?:conj)\.?\b|连词|连\b/i.test(raw)) return "conj";
  if (/\b(?:adv|ad)\.?\b|副词|副\b/i.test(raw)) return "adv";
  if (/\b(?:adj|a)\.?\b|形容词|形\b/i.test(raw)) return "adj";
  if (/\b(?:vt|vi|v)\.?\b|动词|动\b/i.test(raw)) return "verb";
  if (/的$/.test(mainMeaning)) return "adj";
  if (/地$/.test(mainMeaning)) return "adv";
  return "noun";
}

function normalizeUsageKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[’]/g, "'")
    .replace(/^[^a-z]+|[^a-z]+$/g, "");
}

const USAGE_EXAMPLE_LIMIT = 4;

function mergeUsageExamples(
  ...groups: Array<WordUsageExample[] | undefined>
): WordUsageExample[] {
  const merged: WordUsageExample[] = [];
  const seen = new Set<string>();

  for (const group of groups) {
    for (const item of group ?? []) {
      const phrase = item.phrase.trim();
      const chinese = item.chinese.trim();
      const key = normalizeUsageKey(phrase);
      if (!phrase || !chinese || seen.has(key)) continue;
      seen.add(key);
      merged.push({ ...item, phrase, chinese });
      if (merged.length >= USAGE_EXAMPLE_LIMIT) return merged;
    }
  }

  return merged;
}

function getSentenceContextUsage(
  target: string,
  sentenceInfo?: SentenceInfo | null
): WordUsageExample[] {
  if (!sentenceInfo?.english) return [];

  const targetKey = normalizeUsageKey(target);
  if (!targetKey) return [];

  const tokens = Array.from(
    sentenceInfo.english.matchAll(/[A-Za-z]+(?:'[A-Za-z]+)?/g)
  ).map((match) => match[0]);
  const matchIndex = tokens.findIndex((token) => normalizeUsageKey(token) === targetKey);
  if (matchIndex < 0) return [];

  const start = Math.max(0, matchIndex - 2);
  const end = Math.min(tokens.length, matchIndex + 3);
  const phrase = tokens.slice(start, end).join(" ");
  if (!phrase || normalizeUsageKey(phrase) === targetKey) return [];

  return [
    {
      label: "原句应用",
      phrase: sentenceInfo.english.trim(),
      chinese: sentenceInfo.chinese
        ? `原句：${sentenceInfo.chinese}`
        : "来自原句的自然用法",
      note: phrase !== sentenceInfo.english.trim() ? `关键词附近：${phrase}` : undefined,
    },
  ];
}

const FRUIT_WORDS = new Set([
  "apple",
  "orange",
  "pear",
  "banana",
  "grape",
  "watermelon",
  "strawberry",
  "peach",
  "fruit",
]);

const FOOD_WORDS = new Set([
  "bread",
  "cake",
  "egg",
  "rice",
  "noodle",
  "noodles",
  "sandwich",
  "salad",
  "pizza",
  "pie",
  "hamburger",
  "food",
  "meal",
  "breakfast",
  "lunch",
  "dinner",
  "supper",
]);

const DRINK_WORDS = new Set(["water", "milk", "juice", "tea", "coffee"]);
const SCHOOL_WORDS = new Set(["book", "bag", "pen", "pencil", "ruler", "desk", "chair", "class", "homework", "school", "teacher", "student"]);
const PLACE_WORDS = new Set(["home", "school", "classroom", "library", "park", "zoo", "room", "shop", "hospital"]);
const ANIMAL_WORDS = new Set(["cat", "dog", "bird", "fish", "rabbit", "tiger", "lion", "panda", "monkey", "animal"]);
const TIME_WORDS = new Set(["morning", "afternoon", "evening", "night", "today", "tomorrow", "week", "month", "year", "time"]);
const AUXILIARY_OR_LIGHT_VERB_KEYS = new Set([
  "be",
  "am",
  "is",
  "are",
  "was",
  "were",
  "have",
  "has",
  "had",
  "do",
  "does",
  "did",
  "can",
  "could",
  "may",
  "might",
  "must",
  "shall",
  "should",
  "will",
  "would",
]);

function startsWithVowelSound(word: string): boolean {
  return /^[aeiou]/i.test(word.trim());
}

function withArticle(word: string): string {
  return `${startsWithVowelSound(word) ? "an" : "a"} ${word}`;
}

function pluralizeWord(word: string): string {
  if (/[^aeiou]y$/i.test(word)) return word.replace(/y$/i, "ies");
  if (/(s|x|ch|sh)$/i.test(word)) return `${word}es`;
  if (/s$/i.test(word)) return word;
  return `${word}s`;
}

function hasAnyWord(set: Set<string>, key: string, meaning: string): boolean {
  if (set.has(key)) return true;
  if (set === FRUIT_WORDS) return /水果|苹果|橘|橙|梨|香蕉|葡萄|西瓜|草莓|桃/.test(meaning);
  if (set === FOOD_WORDS) return /食物|面包|蛋糕|鸡蛋|米饭|面条|三明治|沙拉|披萨|馅饼|早饭|午饭|晚饭/.test(meaning);
  if (set === DRINK_WORDS) return /水|牛奶|果汁|茶|咖啡|饮料/.test(meaning);
  if (set === SCHOOL_WORDS) return /书|书包|钢笔|铅笔|尺|课桌|椅子|课堂|作业|学校|老师|学生/.test(meaning);
  if (set === PLACE_WORDS) return /家|学校|教室|图书馆|公园|动物园|房间|商店|医院/.test(meaning);
  if (set === ANIMAL_WORDS) return /动物|猫|狗|鸟|鱼|兔|虎|狮|熊猫|猴/.test(meaning);
  if (set === TIME_WORDS) return /早上|下午|晚上|夜晚|今天|明天|星期|月份|年份|时间/.test(meaning);
  return false;
}

function getThemeUsageExamples(
  target: string,
  meaning: string,
  kind: WordKind,
  band: VocabularyBand
): WordUsageExample[] {
  const key = normalizeUsageKey(target);
  const single = withArticle(target);
  const plural = pluralizeWord(target);

  if (hasAnyWord(FRUIT_WORDS, key, meaning)) {
    if (key === "fruit") {
      return [
        { label: "常用搭配", phrase: "fresh fruit", chinese: "新鲜水果" },
        { label: "动作搭配", phrase: "eat some fruit", chinese: "吃一些水果" },
        { label: "生活场景", phrase: "fruit salad", chinese: "水果沙拉" },
        { label: "完整句", phrase: "Which fruit do you like best?", chinese: "你最喜欢哪种水果？" },
      ];
    }
    return [
      { label: "数量搭配", phrase: single, chinese: `一个${meaning}` },
      { label: "动作搭配", phrase: `eat ${single}`, chinese: `吃一个${meaning}` },
      { label: "生活场景", phrase: `${target} juice`, chinese: `${meaning}汁` },
      { label: "完整句", phrase: `This ${target} is sweet.`, chinese: `这个${meaning}很甜。` },
    ];
  }

  if (hasAnyWord(FOOD_WORDS, key, meaning)) {
    if (key === "meal") {
      return [
        { label: "动作搭配", phrase: "have a meal", chinese: "吃一顿饭" },
        { label: "准备食物", phrase: "cook a meal", chinese: "做一顿饭" },
        { label: "一起吃饭", phrase: "share a meal", chinese: "一起吃一顿饭" },
        { label: "完整句", phrase: "I have a meal with my family.", chinese: "我和家人一起吃饭。" },
      ];
    }

    if (["breakfast", "lunch", "dinner", "supper"].includes(key)) {
      const timePhrase =
        key === "breakfast"
          ? "in the morning"
          : key === "lunch"
            ? "at noon"
            : "in the evening";
      const chineseTime =
        key === "breakfast" ? "早上" : key === "lunch" ? "中午" : "晚上";
      return [
        { label: "动作搭配", phrase: `have ${target}`, chinese: `吃${meaning}` },
        { label: "动作搭配", phrase: `eat ${target}`, chinese: `吃${meaning}` },
        { label: "准备食物", phrase: `make ${target}`, chinese: `做${meaning}` },
        { label: "完整句", phrase: `I have ${target} ${timePhrase}.`, chinese: `我${chineseTime}吃${meaning}。` },
      ];
    }

    const foodTarget = key === "noodle" ? "noodles" : target;
    const countableFood = ["sandwich", "egg", "hamburger"].includes(key);
    const foodObject = countableFood || key === "pie"
      ? withArticle(target)
      : foodTarget;
    const questionObject = countableFood ? foodObject : `some ${foodTarget}`;
    return [
      { label: "动作搭配", phrase: `eat ${foodObject}`, chinese: `吃${meaning}` },
      { label: "准备食物", phrase: `make ${foodObject}`, chinese: `做${meaning}` },
      { label: "完整句", phrase: `I have ${foodObject} for lunch.`, chinese: `我午饭吃${meaning}。` },
      { label: "问答场景", phrase: `Would you like ${questionObject}?`, chinese: `你想要${countableFood ? "一个" : "一些"}${meaning}吗？` },
    ];
  }

  if (hasAnyWord(DRINK_WORDS, key, meaning)) {
    return [
      { label: "动作搭配", phrase: `drink ${target}`, chinese: `喝${meaning}` },
      { label: "数量搭配", phrase: `a glass of ${target}`, chinese: `一杯${meaning}` },
      { label: "请求句", phrase: `Can I have some ${target}?`, chinese: `我可以喝一些${meaning}吗？` },
      { label: "完整句", phrase: `The ${target} is cold.`, chinese: `这${meaning}是凉的。` },
    ];
  }

  if (hasAnyWord(SCHOOL_WORDS, key, meaning)) {
    return [
      { label: "物主搭配", phrase: `my ${target}`, chinese: `我的${meaning}` },
      { label: "课堂动作", phrase: `open your ${target}`, chinese: `打开你的${meaning}` },
      { label: "位置句", phrase: `The ${target} is on the desk.`, chinese: `${meaning}在课桌上。` },
      { label: "问答场景", phrase: `Where is your ${target}?`, chinese: `你的${meaning}在哪里？` },
    ];
  }

  if (hasAnyWord(PLACE_WORDS, key, meaning)) {
    return [
      { label: "地点搭配", phrase: `at ${target}`, chinese: `在${meaning}` },
      { label: "动作搭配", phrase: `go to ${target}`, chinese: `去${meaning}` },
      { label: "位置句", phrase: `I am in the ${target}.`, chinese: `我在${meaning}里。` },
      { label: "问答场景", phrase: `How can I get to the ${target}?`, chinese: `我怎样到${meaning}？` },
    ];
  }

  if (hasAnyWord(ANIMAL_WORDS, key, meaning)) {
    return [
      { label: "数量搭配", phrase: single, chinese: `一只${meaning}` },
      { label: "描述句", phrase: `The ${target} is cute.`, chinese: `这只${meaning}很可爱。` },
      { label: "动作句", phrase: `${plural} can run.`, chinese: `${meaning}会跑。` },
      { label: "问答场景", phrase: `Do you like ${plural}?`, chinese: `你喜欢${meaning}吗？` },
    ];
  }

  if (hasAnyWord(TIME_WORDS, key, meaning)) {
    if (key === "time") {
      return [
        { label: "常用搭配", phrase: "have time", chinese: "有时间" },
        { label: "常用搭配", phrase: "free time", chinese: "空闲时间" },
        { label: "准时表达", phrase: "on time", chinese: "准时" },
        { label: "问答场景", phrase: "What time is it?", chinese: "现在几点？" },
      ];
    }
    return [
      { label: "时间搭配", phrase: `in the ${target}`, chinese: `在${meaning}` },
      { label: "频率表达", phrase: `every ${target}`, chinese: `每个${meaning}` },
      { label: "完整句", phrase: `I read in the ${target}.`, chinese: `我在${meaning}读书。` },
      { label: "问答场景", phrase: `What time is it?`, chinese: `现在几点？` },
    ];
  }

  if (kind === "verb") {
    return [
      { label: "能力表达", phrase: `can ${target}`, chinese: `会${meaning}` },
      { label: "计划表达", phrase: `want to ${target}`, chinese: `想要${meaning}` },
      { label: "完整句", phrase: `I ${target} every day.`, chinese: `我每天${meaning}。` },
      { label: "否定句", phrase: `I don't ${target} now.`, chinese: `我现在不${meaning}。` },
    ];
  }

  if (kind === "adj") {
    return [
      { label: "程度搭配", phrase: `very ${target}`, chinese: `很${meaning}` },
      { label: "系表结构", phrase: `look ${target}`, chinese: `看起来${meaning}` },
      { label: "名词前修饰", phrase: `a ${target} day`, chinese: `一个${meaning}的日子` },
      { label: "完整句", phrase: `The room is ${target}.`, chinese: `这个房间很${meaning}。` },
    ];
  }

  if (kind === "adv") {
    return [
      { label: "修饰动作", phrase: `read ${target}`, chinese: `${meaning}地读` },
      { label: "修饰动作", phrase: `answer ${target}`, chinese: `${meaning}地回答` },
      { label: "完整句", phrase: `Please speak ${target}.`, chinese: `请${meaning}地说。` },
      { label: "课堂提醒", phrase: `Listen ${target}.`, chinese: `${meaning}地听。` },
    ];
  }

  if (kind === "prep" || kind === "conj") return [];

  return band === "senior"
    ? [
        { label: "学术搭配", phrase: `focus on ${target}`, chinese: `关注${meaning}` },
        { label: "处理问题", phrase: `deal with ${target}`, chinese: `处理${meaning}` },
        { label: "完整句", phrase: `This article is about ${target}.`, chinese: `这篇文章是关于${meaning}的。` },
        { label: "写作表达", phrase: `the idea of ${target}`, chinese: `${meaning}这个想法` },
      ]
    : [
        { label: "数量搭配", phrase: single, chinese: `一个/一种${meaning}` },
        { label: "物主搭配", phrase: `my ${target}`, chinese: `我的${meaning}` },
        { label: "完整句", phrase: `I can see ${single}.`, chinese: `我能看见一个${meaning}。` },
        { label: "问答场景", phrase: `Where is the ${target}?`, chinese: `这个${meaning}在哪里？` },
      ];
}

const FUNCTION_WORD_KEYS = new Set([
  ...Object.keys(FUNCTION_USAGE_EXAMPLES),
  ...Object.keys(PRONOUN_USAGE_EXAMPLES),
  "a",
  "an",
  "the",
  "as",
  "of",
  "to",
  "for",
  "and",
  "she",
  "some",
]);

function isLikelyFunctionWord(
  target: string,
  meaning: string | null | undefined,
  kind: WordKind
): boolean {
  const key = normalizeUsageKey(target);
  const rawMeaning = meaning ?? "";
  return (
    FUNCTION_WORD_KEYS.has(key) ||
    kind === "prep" ||
    kind === "conj" ||
    /\b(?:pron|art|aux|modal)\.?\b|代词|冠词|情态|助动词|连词|介词/.test(rawMeaning)
  );
}

function getFallbackUsageExamples(
  target: string,
  meaning: string,
  kind: WordKind,
  band: VocabularyBand
): WordUsageExample[] {
  if (kind === "verb") {
    return [
      { phrase: `try to ${target}`, chinese: `试着${meaning}` },
      { phrase: `need to ${target}`, chinese: `需要${meaning}` },
    ];
  }

  if (kind === "adj") {
    return [
      { phrase: `very ${target}`, chinese: `很${meaning}` },
      { phrase: `look ${target}`, chinese: `看起来${meaning}` },
    ];
  }

  if (kind === "adv") {
    return [
      { phrase: `work ${target}`, chinese: `${meaning}地做事` },
      { phrase: `answer ${target}`, chinese: `${meaning}地回答` },
    ];
  }

  if (kind === "prep" || kind === "conj") return [];

  if (band === "senior") {
    return [
      { phrase: `focus on ${target}`, chinese: `关注${meaning}` },
      { phrase: `deal with ${target}`, chinese: `处理${meaning}` },
    ];
  }

  return [
    { phrase: `talk about ${target}`, chinese: `谈论${meaning}` },
    { phrase: `learn about ${target}`, chinese: `了解${meaning}` },
  ];
}

export function getWordUsageExamples(
  word: Word,
  groupName?: string,
  sentenceInfo?: SentenceInfo | null,
  cleaned = cleanMeaning(word.meaning)
): WordUsageExample[] {
  const target = word.word.trim();
  const meaning = cleaned.split("，", 1)[0] || "这个词";
  const kind = getWordKind(word.meaning, meaning);
  const band = getVocabularyBand(groupName);

  if (!target) return [];

  const key = normalizeUsageKey(target);
  const sentenceUsage = getSentenceContextUsage(target, sentenceInfo);
  const commonUsage =
    PRONOUN_USAGE_EXAMPLES[key] ?? COMMON_USAGE_EXAMPLES[key] ?? FUNCTION_USAGE_EXAMPLES[key];
  const functionLike = isLikelyFunctionWord(target, word.meaning, kind) || AUXILIARY_OR_LIGHT_VERB_KEYS.has(key);

  const themeUsage = functionLike ? [] : getThemeUsageExamples(target, meaning, kind, band);
  if (Array.isArray(commonUsage)) {
    return mergeUsageExamples(sentenceUsage, commonUsage, themeUsage);
  }

  // Function words are easy to misuse with templates, so never force a fake phrase.
  if (functionLike) {
    return mergeUsageExamples(sentenceUsage);
  }

  return mergeUsageExamples(
    sentenceUsage,
    themeUsage,
    getFallbackUsageExamples(target, meaning, kind, band)
  );
}
