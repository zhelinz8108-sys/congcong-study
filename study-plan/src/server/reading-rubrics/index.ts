import "server-only";
import { featuredRubrics } from "./featured";
import { informationRubrics } from "./information";
import { lifeRubrics } from "./life";
import { storyRubrics } from "./story";
import type { Rubrics } from "./rule";
import { scoreShortAnswer } from "./score";
import type { ChineseReadingQuestion } from "../../lib/chinese-reading";

const rubrics: Rubrics = { ...featuredRubrics, ...informationRubrics, ...lifeRubrics, ...storyRubrics };

export function markReadingShort(question: ChineseReadingQuestion, body: string, value: string) {
  const rules = rubrics[question.id];
  if (!rules || rules.length !== question.scoringPoints.length) throw new Error("简答题评分规则暂不可用。");
  return scoreShortAnswer(question.prompt, body, value, rules);
}
