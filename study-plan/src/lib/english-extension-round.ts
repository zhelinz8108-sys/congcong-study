import type { BankProgress, BankQuestionRef, BankResponse } from "./grade6-bank-types";

export const roundSize = 5;

export function answered(response?: BankResponse) {
  return !!response && (response.submitted || response.submissions > 0);
}

// Groups have stable boundaries. Submitting or skipping never changes the five
// questions on screen, and a deep link always opens the same group.
export function practiceGroup(questions: BankQuestionRef[], current: string, responses: BankProgress["responses"]) {
  const position = Math.max(0, questions.findIndex(q => q.id === current));
  const start = position - position % roundSize;
  const group = questions.slice(start, start + roundSize);
  const pending = (q: BankQuestionRef) => !answered(responses[q.id]);
  const next = [...group.slice(position - start + 1), ...group.slice(0, position - start)].find(pending);
  const another = [...questions.slice(start + group.length), ...questions.slice(0, start)].find(pending);
  return { group, next, another };
}

export function resumeQuestion(questions: BankQuestionRef[], { lastQuestionId, responses }: BankProgress) {
  const last = questions.find(q => q.id === lastQuestionId);
  if (last) {
    if (!answered(responses[last.id])) return last.id;
    const { next, another } = practiceGroup(questions, last.id, responses);
    return (next ?? another ?? last).id;
  }
  return (questions.find(q => !answered(responses[q.id])) ?? questions[0]).id;
}
