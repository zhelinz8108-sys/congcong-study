// A choice puts the correct text first. The server permutes it before publication.
export type Item = [
  prompt: string,
  answer: string | string[],
  explanation: string,
  distractors?: string[] | "open"
];
export type Group = {
  topic: string;
  context?: string;
  items: Item[];
};
export type Lesson = {
  title: string;
  subtitle: string;
  words: [english: string, meaning: string, usage: string][];
  phrases: [english: string, meaning: string][];
  sections: {
    title: string;
    rows: [point: string, note: string, example?: string][];
  }[];
  practice: Group[];
  test: Group[];
  advanced: Group[];
};
