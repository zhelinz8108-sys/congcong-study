export type CheckQuestion = {
  prompt: string;
  options: string[];
  answer: number;
  why: string;
};

export type ExamQuestion = CheckQuestion & {
  unit: number;
  skill: "听力" | "语音" | "词句" | "语法" | "情景交际" | "阅读";
  audio?: string;
  passage?: string;
};

export type ReviewUnit = {
  id: number;
  title: string;
  theme: string;
  goal: string;
  words: [string, string][];
  chunks: [string, string][];
  steps: { cue: string; rule: string; example: string; tip: string }[];
  sound: { label: string; examples: string[]; hint: string };
  mistake: { wrong: string; right: string; why: string };
  dialogue: [string, string];
  writing: { task: string; plan: [string, string, string]; model: string[] };
  quiz: CheckQuestion[];
};
