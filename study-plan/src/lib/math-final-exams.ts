export const finalExamNames = [
  "卷一", "卷二", "卷三", "卷四", "卷五", "卷六", "卷七", "卷八", "卷九", "卷十",
  "卷十一", "卷十二", "卷十三", "卷十四", "卷十五", "卷十六", "卷十七", "卷十八", "卷十九", "卷二十",
  "卷二十一", "卷二十二", "卷二十三", "卷二十四", "卷二十五", "卷二十六", "卷二十七", "卷二十八", "卷二十九", "卷三十",
  "卷三十一", "卷三十二", "卷三十三", "卷三十四", "卷三十五", "卷三十六", "卷三十七", "卷三十八", "卷三十九", "卷四十",
];

// Permanent IDs are used for saves, browser backups, versioned links and PDFs.
// Inserting a volume in the directory must never renumber those records.
export const sourceExamIds = Array.from({ length: 12 }, (_, i) => i + 41);
export const finalExamOrder = [1, 2, 3, 4, 5, 6, ...sourceExamIds, ...Array.from({ length: 34 }, (_, i) => i + 7)];
const displayNames = [...finalExamNames, "卷四十一", "卷四十二", "卷四十三", "卷四十四",
  "卷四十五", "卷四十六", "卷四十七", "卷四十八", "卷四十九", "卷五十", "卷五十一", "卷五十二"];
export function isSourceExam(id: number) { return sourceExamIds.some(n => n === id); }
export function displayExamNumber(id: number) { return finalExamOrder.indexOf(id) + 1; }
export function examTitle(id: number) {
  const prefix = isSourceExam(id) ? "教辅原题" : isSprintExam(id) ? "冲刺" : "模拟";
  return prefix + displayNames[displayExamNumber(id) - 1];
}
export function examAtRoute(value: string, edition?: string | string[]) {
  const n = finalExamNumber(value);
  if (!n) return null;
  if (edition === undefined) return finalExamOrder[n - 1];
  // Existing explicit edition links refer to the stored paper ID.
  if (edition === "original") return hasOriginalExam(n) ? n : null;
  return (edition === "4" || edition === "5") && n >= 7 && n <= 40 ? n : null;
}

export function hasOriginalExam(number: number) {
  return number >= 11 && number <= 30;
}

export function isSprintExam(number: number) {
  return number >= 31 && number <= 40;
}
// Edition 4 has a new set of fields at the old 27–32 positions. Never
// interpret answers cached by earlier versions as work on these questions.
export function examEdition(number: number, legacy = false, prior = false) {
  if (isSourceExam(number)) return 6;
  if (number >= 7 && !legacy && !prior) return 5;
  return number >= 6 && !legacy ? 4 : 1;
}
export function finalExamSections(number: number, legacy = false) {
  if (isSourceExam(number)) return ["选择题", "填空题", "综合探究", "计算与方程", "读图与计算", "解决问题"];
  return ["选择题", "填空题", examEdition(number, legacy) >= 4 ? "综合探究" : "判断并说明理由", "计算与方程", "读图与作图", "解决问题"];
}
export type FinalExamEdition = "student" | "answers";

export function finalExamNumber(value: string) {
  if (!/^[1-9]\d*$/.test(value)) return null;
  const number = Number(value);
  return number <= finalExamOrder.length ? number : null;
}

export function finalExamPdf(number: number, edition: FinalExamEdition, prior = false) {
  return `/api/grade-six-reviews/math-final-${edition}-${number}?download=1${prior ? "&edition=4" : ""}`;
}

export const finalExamGroups = [[0, 12], [12, 26], [26, 32], [32, 38], [38, 43], [43, 50]] as const;
export const finalExamQuestionPoints = 2;
export type ExamSummary = { paper: number; score: number | null; answered: number };
export type ExamValues = Record<string, string>;
export type ExamField = {
  id: string;
  label: string;
  kind: "choice" | "multi" | "number" | "ratio" | "simplestRatio" | "simplestFraction" | "point" | "path" | "binary" | "pi";
  options?: { value: string; html: string }[];
  unit?: string;
};
export type GridPoint = [number, number];
export type ExamGrid = { points: Record<string, GridPoint>; edges: [string, string][]; circle: boolean; route?: boolean };
export type ExamQuestion = { sourcePage?: string; section?: number; sourceNumber?: number; choiceHint?: string; stem: string; figure?: string; grid?: ExamGrid; fields: ExamField[] };
export type ExamMark = { correct: boolean; answer: string; explanation: string; figure?: string; fieldAnswers: string[] };
export type ExamState = { values: ExamValues; revision: number; submittedAt?: string; score?: number; marks?: ExamMark[] };

export function questionAnswered(question: ExamQuestion, values: ExamValues) {
  return question.fields.every(field => Boolean(values[field.id]?.trim()));
}

export function readPoint(value: string): GridPoint | null {
  const match = /^\(?\s*(-?\d{1,3})\s*[,、]\s*(-?\d{1,3})\s*\)?$/.exec(value.normalize("NFKC").trim());
  return match ? [Number(match[1]), Number(match[2])] : null;
}
export function readPath(value: string): GridPoint[] | null {
  const parts = value.normalize("NFKC").split(/\s*(?:;|→|->)\s*/);
  const points = parts.map(readPoint);
  return points.length >= 2 && points.length <= 32 && points.every(point => point !== null) ? points : null;
}

export function examGroupsFor(questions: ExamQuestion[]): readonly (readonly [number,number])[] {
  if (questions[0]?.section === undefined) return finalExamGroups;
  let end = 0;
  return finalExamGroups.map((_, section) => {
    const start = end;
    while (end < questions.length && questions[end].section === section) end++;
    return [start,end] as const;
  });
}

// Existing MathML and element attributes are already typeset. Convert only
// fraction literals in the text of an option in the revised papers.
export function formatChoiceFractions(html: string) {
  return html.split(/(<math\b[\s\S]*?<\/math>|<[^>]*>)/gi).map((part,i)=>i%2 ? part :
    part.replace(/(?<![\d/])(-?\d+π?)\/(\d+)(?![\d/])/g,
      "<math><mfrac><mtext>$1</mtext><mn>$2</mn></mfrac></math>")).join("");
}
