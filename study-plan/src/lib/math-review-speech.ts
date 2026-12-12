import type { MathGeneratedUnit } from "./math-generated-practice";

type SpeechSegment = {
  text: string;
  gapMs?: number;
};

export type SpeechPayload = string | SpeechSegment[];

function mathFormulaToSpeech(text: string): string {
  return text
    .replace(/(\d+)\/(\d+)/g, (_, numerator: string, denominator: string) => {
      return `${denominator}分之${numerator}`;
    })
    .replace(/cm²/g, "平方厘米")
    .replace(/dm²/g, "平方分米")
    .replace(/m²/g, "平方米")
    .replace(/cm³/g, "立方厘米")
    .replace(/dm³/g, "立方分米")
    .replace(/m³/g, "立方米")
    .replace(/×/g, "乘以")
    .replace(/÷/g, "除以")
    .replace(/=/g, "等于")
    .replace(/\+/g, "加")
    .replace(/-/g, "减")
    .replace(/x/g, "未知数 x")
    .replace(/X/g, "未知数 x");
}

function normalizeMathSpeechText(text: string): string {
  return mathFormulaToSpeech(text)
    .replace(/[：:；;。]/g, "，")
    .replace(/[、]/g, "和")
    .replace(/[（）()]/g, "，")
    .replace(/“|”|「|」|《|》/g, "")
    .replace(/第\s*(\d+)\s*点/g, "第 $1 点")
    .replace(/，+/g, "，")
    .replace(/\s+/g, " ")
    .replace(/\s*，\s*/g, "，")
    .trim();
}

function compactMathSpeechText(text: string): string {
  return normalizeMathSpeechText(text)
    .replace(/，$/g, "")
    .replace(/，/g, "， ");
}

function makeSpeechSegment(text: string, gapMs = 35): SpeechSegment {
  return { text: compactMathSpeechText(text), gapMs };
}

function splitLongSpeechSegment(segment: SpeechSegment): SpeechSegment[] {
  if (segment.text.length <= 150) {
    return [segment];
  }

  const parts = segment.text.split("，").filter(Boolean);
  const chunks: SpeechSegment[] = [];
  let current = "";

  parts.forEach((part) => {
    const next = current ? `${current}，${part}` : part;
    if (next.length > 135 && current) {
      chunks.push({ text: current, gapMs: 20 });
      current = part;
    } else {
      current = next;
    }
  });

  if (current) {
    chunks.push({ text: current, gapMs: segment.gapMs ?? 35 });
  }

  return chunks;
}

export function buildMathSpeechSegments(payload: SpeechPayload): SpeechSegment[] {
  const segments = Array.isArray(payload)
    ? payload
    : payload
        .split(/[。；;]+/)
        .map((part) => makeSpeechSegment(part))
        .filter((segment) => segment.text.length > 0);

  return segments.flatMap(splitLongSpeechSegment);
}

export function buildSectionSpeechText(prefix: string, section: { title: string; items: string[] }) {
  return `${prefix}，${section.title}。${section.items.join("。")}`;
}

export function buildChecklistSpeechText(title: string, items: string[]) {
  return `${title}。${items.map((item, index) => `第 ${index + 1} 点，${item}`).join("。")}`;
}

export function buildUnitReviewSpeechSegments(unit: MathGeneratedUnit): SpeechSegment[] {
  return [
    makeSpeechSegment(`现在复习 ${unit.shortTitle}，重点是 ${unit.focus}`, 120),
    makeSpeechSegment(unit.review.overview, 120),
    ...unit.review.knowledge.map((section) =>
      makeSpeechSegment(
        `知识点，${section.title}。${section.items
          .map((item, index) => `${index === 0 ? "先记住" : "再看"}，${item}`)
          .join("。")}`,
        100
      )
    ),
    ...unit.review.strategies.map((section) =>
      makeSpeechSegment(
        `解题思路，${section.title}。${section.items
          .map((item, index) => `${index === 0 ? "第一步" : index === 1 ? "接着" : "然后"}，${item}`)
          .join("。")}`,
        100
      )
    ),
    makeSpeechSegment(
      `容易错的地方，${unit.review.commonMistakes
        .map((item, index) => `${index + 1}，${item}`)
        .join("。")}`,
      100
    ),
    makeSpeechSegment(
      `做题前这样检查，${unit.review.beforePractice
        .map((item, index) => `${index + 1}，${item}`)
        .join("。")}`,
      80
    ),
  ];
}
