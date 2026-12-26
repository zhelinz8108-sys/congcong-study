import type { ChineseReadingTopicKey } from "../chinese-reading";

export type Method = {
  id: string;
  title: string;
  cue: string;
  topic?: ChineseReadingTopicKey;
  steps: [string, string, string];
  text: string;
  question: string;
  evidence: string[];
  reasoning: string;
  weak: string;
  why: string;
  answer: string;
  practice: {
    text: string;
    question: string;
    hint: string;
    answer: string;
    checks: string[];
  };
};

export const groups = {
  story: "记叙文",
  information: "说明文与多材料",
  classics: "古诗文",
  language: "审题与基础",
  writing: "写作",
};

export type Group = keyof typeof groups;
export type MethodLink = Pick<Method, "id" | "title" | "cue" | "topic"> & { group: Group };
