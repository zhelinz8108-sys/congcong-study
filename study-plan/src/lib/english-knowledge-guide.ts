import type { AnnualSection, AnnualSectionSummary } from "./annual-knowledge";
import type { EnglishSixKnowledgeUnitSummary } from "./english-six-knowledge";

export type GuideUnit = EnglishSixKnowledgeUnitSummary & {
  sections: { id: string; title: string }[];
  practice: { point: number; title: string; terms: string }[];
};

type Scene = {
  name: string;
  alt: string;
  question: string;
  model: string;
  meaning: string;
};

export const scenes: Record<number, Scene> = {
  1: {
    name: "全力以赴", alt: "女孩奋力冲过终点，同学们在赛道旁欢呼",
    question: "What are the children doing beside the track?",
    model: "They are cheering for the girl as she crosses the finish line.",
    meaning: "女孩冲过终点时，他们正在为她加油。",
  },
  2: {
    name: "诚实守信", alt: "金黄的银杏树下，男孩把捡到的钱包交还给女孩",
    question: "What did the boy do with the wallet?",
    model: "He gave it back to the girl.", meaning: "他把钱包还给了女孩。",
  },
  3: {
    name: "了不起的人", alt: "科学家指导女孩用显微镜做观察",
    question: "How is the scientist helping the girl?",
    model: "She is showing her how to use a microscope.", meaning: "她正在教女孩如何使用显微镜。",
  },
  4: {
    name: "欢聚一堂", alt: "圆月和灯笼下，一家人围坐在一起吃晚饭",
    question: "What can you see on the table?",
    model: "I can see a plate of dumplings and some cups of tea.", meaning: "我看见一盘饺子和几杯茶。",
  },
  5: {
    name: "守护洁净城市", alt: "两个孩子在河畔捡拾塑料瓶，清理路边的垃圾",
    question: "What can we do to keep our city clean?",
    model: "We can pick up litter and put it in the bin.", meaning: "我们可以捡起垃圾，把它放进垃圾桶。",
  },
  6: {
    name: "绿色出行", alt: "孩子们骑自行车穿过有风力发电机的湖边草地",
    question: "Why do the children ride their bikes?",
    model: "Riding a bike saves energy and keeps the air clean.", meaning: "骑车既节约能源，又能保持空气清新。",
  },
  7: {
    name: "旧物新生", alt: "女孩在旧铁罐上画花，把它做成漂亮的笔筒",
    question: "What can we make from an old can?",
    model: "We can turn it into a pencil holder.", meaning: "我们可以把它改造成笔筒。",
  },
  8: {
    name: "过去与现在", alt: "男孩对着老照片看同一座石桥，远处已经有了高铁和高楼",
    question: "What has changed in the city?",
    model: "There were no tall buildings in the old photo. Now there are many.",
    meaning: "老照片里没有高楼。现在有很多了。",
  },
  9: {
    name: "听一听", alt: "戴着耳机的女孩坐在开满白花的河边，翠鸟停在枝头",
    question: "Where is the little bird?",
    model: "It is sitting on a branch above the girl.", meaning: "它停在女孩上方的树枝上。",
  },
  10: {
    name: "故事开头", alt: "一只白色纸船从翻开的书里驶向晚霞中的灯塔",
    question: "Where is the paper boat going?",
    model: "It is sailing towards the lighthouse.", meaning: "它正驶向灯塔。",
  },
  11: {
    name: "认一认", alt: "男孩手里拿着帆船卡片，桌上有苹果、小猫、风筝和梨的图片",
    question: "Which two pictures show fruit?",
    model: "The apple and the pear.", meaning: "苹果和梨。",
  },
  12: {
    name: "聊一聊", alt: "图书馆里，两个同学坐在地球仪旁交谈",
    question: "What do you think they are talking about?",
    model: "Maybe they are planning a trip around the world.", meaning: "也许他们在计划一次环球旅行。",
  },
};

const fold = (value: string) => value.normalize("NFKC").toLowerCase().replace(/[^a-z0-9\p{Script=Han}]/gu, "");

// Match named lessons first. Lower-term units use the same numbers and belong
// in the supplemental groups, even when their titles contain “Unit 1” etc.
export function linkedUnit(chapter: AnnualSectionSummary, units: EnglishSixKnowledgeUnitSummary[]) {
  const label = [chapter.group, chapter.title, chapter.slug].join(" ").normalize("NFKC");
  if (/下册|六下|第二学期|下学期|\b6b\b|lower|spring/i.test(label)) return;
  const title = fold(chapter.title + " " + chapter.subtitle);
  const named = units.find(unit => title.includes(fold(unit.title)));
  if (named) return named.number;
  if (!/上册|六上|第一学期|上学期|\b6a\b|upper|autumn/i.test(label)) return;
  const match = label.match(/(?:unit|upper|6a)[\s_-]*0?([1-8])(?!\d)|第\s*([一二三四五六七八1-8])\s*单元/i);
  const n = match?.[1] ?? match?.[2];
  return n ? Number(n) || "一二三四五六七八".indexOf(n) + 1 : undefined;
}

export function sceneForTopic(text: string) {
  if (/进行时|现在分词/.test(text)) return 1;
  if (/过去时|动词过去式/.test(text)) return 2;
  if (/助人|帮助他人/.test(text)) return 3;
  if (/节日|家庭|家人/.test(text)) return 4;
  if (/情态动词|祈使句|垃圾/.test(text)) return 5;
  if (/低碳|交通|旅行|环保/.test(text)) return 6;
  if (/变废为宝|动手制作/.test(text)) return 7;
  if (/现在完成时|there be/i.test(text)) return 8;
  if (/词汇|词语|单词|词表|词组|短语|拼写|word|vocab|level-two/i.test(text)) return 11;
  if (/语音|读音|音标|听力|phon|listen/i.test(text)) return 9;
  if (/写作|阅读|语法|时态|句型|作文|读写|grammar|writing|reading/i.test(text)) return 10;
  return 12;
}

// Select a picture whose objects are actually in this word list when possible.
export function vocabularyScene(chapter: AnnualSection) {
  const table = chapter.blocks.find(block => block.kind === "table" && block.practice === "words");
  if (table?.kind !== "table") return;
  const words = new Set(table.rows.map(row => row[0]?.trim().toLowerCase()));
  const clues = [
    ["shoe", "shoes", "medal"], ["wallet", "key"], ["microscope", "leaf"], ["dumpling", "lantern"],
    ["bottle", "bin"], ["bike", "bicycle"], ["paintbrush", "pencil"], ["camera", "photo"],
  ];
  const match = clues.findIndex(list => list.some(word => words.has(word)));
  return match >= 0 ? match + 1 : undefined;
}

export function matchesGuide(query: string, ...fields: string[]) {
  return fold(fields.join(" ")).includes(fold(query));
}
