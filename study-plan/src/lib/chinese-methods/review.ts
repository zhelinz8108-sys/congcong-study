import type { ChineseReadingTopicKey } from "../chinese-reading";

const topicLesson: Record<ChineseReadingTopicKey, string> = {
  summary: "story-summary",
  character: "story-character",
  sentence: "story-meaning",
  expression: "story-verb",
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
  "read-lab-rain": ["story-opening", "story-word", "info-technique", "info-purpose", "info-qualifier", "read-prompt"],
  "read-lab-gallery": ["info-table", "read-prompt", "info-table", "info-rules", "info-combine", "info-rules"],
};
const standard = ["story-summary", "story-cause", null, "story-title", "story-theme", "story-character"];

export function reviewMethod(passage: string, question: string, topic: ChineseReadingTopicKey) {
  const index = Number(question.slice((passage + "-q").length)) - 1;
  return (byPassage[passage] ?? standard)[index] ?? topicLesson[topic];
}
