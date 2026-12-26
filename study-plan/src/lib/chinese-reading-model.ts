import type { ChineseReadingPassage, ChineseReadingQuestion, ChineseReadingTopic } from "./chinese-reading";

export type ReadingPublicQuestion = Pick<ChineseReadingQuestion, "id" | "type" | "prompt" | "options">;
export type ReadingPublicPassage = Omit<ChineseReadingPassage, "questions"> & { questions: ReadingPublicQuestion[] };
export type ReadingPublicTopic = ChineseReadingTopic;
export type ReadingMark = {
  label: string;
  earned: boolean;
  tip?: string;
  evidence?: string;
};
export type ShortGrade = {
  score: number;
  maxScore: number;
  points: ReadingMark[];
  note?: string;
  historical?: boolean;
};
export type ReadingFeedback = Pick<ChineseReadingQuestion, "answer" | "scoringPoints" | "template" | "explanation" | "mistakeTags"> & { isCorrect: boolean | null; shortGrade?: ShortGrade };
export type ReadingSubmission = { answer: string; feedback: ReadingFeedback; submittedAt: string; previousQuestion?: ReadingPublicQuestion };
export type ReadingMistake = {
  id: string; topicKey: ChineseReadingTopic["key"]; topicName: string; passageId: string; passageTitle: string;
  questionId: string; questionPrompt: string; response: string; answer: string;
  shortGrade?: ShortGrade; mistakeTags: string[]; scoringPoints: string[]; updatedAt: string;
};
