export type Criterion = {
  label: string;
  tip: string;
  // Alternatives belong inside each expression. Require all of the concepts.
  all: RegExp[];
  reject?: RegExp;
  check?: (answer: string) => boolean;
};
export type Rubrics = Record<string, [Criterion, Criterion, Criterion]>;
