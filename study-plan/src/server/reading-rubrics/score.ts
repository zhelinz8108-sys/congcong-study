import type { ShortGrade, ReadingMark } from "../../lib/chinese-reading-model";
import type { Criterion } from "./rule";

function normalize(value: string) {
  return value.normalize("NFKC").replace(/[\s“”‘’"「」『』]/gu, "");
}

// Quote the child's words, never a generated paraphrase. Prefer a complete
// short clause over a single matched word. Limit the length of stored excerpts.
function excerpt(text: string, hits: RegExpExecArray[]) {
  const first = hits.reduce((a, b) => a.index < b.index ? a : b);
  const last = Math.max(...hits.map(h => h.index + h[0].length));
  let start = first.index;
  while (start > 0 && first.index - start < 18 && !/[。!?;,]/.test(text[start - 1])) start--;
  let end = Math.min(last, start + 66);
  while (end < text.length && end - start < 66 && !/[。!?;,]/.test(text[end])) end++;
  return text.slice(start, end).replace(/,/g, "，");
}

function evaluate(rule: Criterion, text: string): ReadingMark {
  const { label, all, reject, check, tip } = rule;
  const missing = { label, earned: false, tip };
  if (!text || !all.length || reject?.test(text)) return missing;
  const hits: RegExpExecArray[] = [];
  for (const pattern of all) {
    const hit = pattern.exec(text);
    if (!hit) return missing;
    hits.push(hit);
  }
  if (check && !check(text)) return missing;
  return { label, earned: true, evidence: excerpt(text, hits) };
}

export function scoreShortAnswer(
  prompt: string, body: string, answer: string, rules: Criterion[],
): ShortGrade {
  let text = normalize(answer).replaceAll(normalize(prompt), "");
  const material = normalize(body);
  if (material && text.includes(material)) text = text.replaceAll(material, "");
  const copied = !/[\p{L}\p{N}]/u.test(text);
  if (copied) text = "";
  const points = rules.map(rule => evaluate(rule, text));
  const score = points.filter(p => p.earned).length;
  return {
    score, maxScore: points.length, points,
    ...(copied ? { note: "试着用自己的话回答题目，选一处原文作证据，再说说它能说明什么。" } : {}),
  };
}
