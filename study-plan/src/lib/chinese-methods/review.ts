import type { ChineseReadingTopicKey } from "../chinese-reading";

const topicLesson: Record<ChineseReadingTopicKey, string> = {
  summary: "story-summary",
  character: "story-character",
  sentence: "story-meaning",
  expression: "story-simile",
  title: "story-title",
  theme: "story-theme",
  information: "info-purpose",
  life: "story-life",
  noncontinuous: "info-table",
};

// One passage can test several skills. These links are for review after submission.
const byPassage: Record<string, string[]> = {
  "read-story-dragon": ["story-meaning", "read-prompt", "story-infer", "story-character", "story-character", "story-theme"],
  "read-story-snow": ["story-setting", "read-prompt", "story-verb", "story-cause", "story-meaning", "story-title"],
  "read-lab-rain": ["story-opening", "story-word", "info-technique", "write-explain", "info-qualifier", "read-prompt"],
  "read-lab-gallery": ["info-table", "read-prompt", "info-table", "info-rules", "info-combine", "info-rules"],
};
const standard = ["story-summary", "read-prompt", null, "story-title", "story-theme", "story-character"];

export function reviewMethod(passage: string, question: string, topic: ChineseReadingTopicKey) {
  const index = Number(question.slice((passage + "-q").length)) - 1;
  if (byPassage[passage]) return byPassage[passage][index] ?? topicLesson[topic];
  if (index === 3 && topic === "information") return "info-technique";
  if (index === 3 && topic === "noncontinuous") return passage.endsWith("-2") ? "info-combine" : "info-table";
  return standard[index] ?? topicLesson[topic];
}
