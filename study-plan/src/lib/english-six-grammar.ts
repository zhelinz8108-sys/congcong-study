export type GrammarTopicRef = {
  id: string;
  unit: number;
  name: string;
  title: string;
  pages: string;
  questionIds: string[];
};

export type GrammarExercise = {
  id: string;
  group: string;
  prompt: string;
  options: string[];
};

export type GrammarTopic = Omit<GrammarTopicRef, "questionIds"> & {
  goal: string;
  notes: { heading: string; detail: string; example: string; zh: string }[];
  tip: string;
  questions: GrammarExercise[];
};
