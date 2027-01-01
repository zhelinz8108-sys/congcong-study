export type Prompt = { id: number; stem: string; options: string[]; pictures?: string[]; points: number };
export type ExamSection = {
  title: string; instruction: string; passage: string; bank: string[]; questions: Prompt[];
};
export type ExamSummary = { number: number; title: string; focus: string };
export type WrittenPaper = ExamSummary & { sections: ExamSection[] };
export type ListeningPaper = WrittenPaper & { times: number[]; task: string; targets: string[] };
export type EnglishPaper = WrittenPaper | ListeningPaper;
export type Explanation = { source?: { title: string; href: string; unit: number; page: number }; focus?: string[]; correct: boolean; blanks?: boolean[]; awarded?: number; answers: string[]; why: string; point: string; lesson: string; related?: { point: string; lesson: string }; script: string };
export type Assessment = { marks: Explanation[]; score: number; perBlank?: boolean; model: string; tip: string; point: string; scripts: string[] };

// Bump together for browser drafts, submissions and cacheable exam media.
export const examRevision = 3;
export const itemCount = 70;
export const writtenCount = 40;
export const writtenSkills = ["语法", "情境表达", "完形填空", "阅读理解"];
export const writtenBands = [60, 10, 15, 15];
export const sprintSkills = ["语言运用", "阅读填记", "交际与应用", "完形填空", "阅读推理"];
export const sprintBands = [50, 10, 10, 15, 15];
export const writtenSkillFor = (index: number) => index < 4 ? 0 : index - 3;
export const writtenPdf = (name: string | number) => "/api/english/final-exams/media/written-" + name + ".pdf?v=" + examRevision;
export const skills = ["听力", "语言与交际", "完形与阅读", "书面表达"];
export const bands = [30, 30, 30, 10];
export const criteria = [
  ["内容", 4, "三个任务要点各 1 分，细节准确、切合情境再得 1 分。"],
  ["语言", 3, "时态和人称、句子结构、词语搭配各 1 分。"],
  ["组织", 2, "顺序清楚、句子衔接自然各 1 分。"],
  ["规范", 1, "达到 50 词，注意拼写、标点、大小写和格式。"],
] as const;
export const writingGuide = "根据要求用英语写一篇不少于 50 词的短文。标题、称呼和署名不计入词数，不出现真实学校或姓名。";
export function skillFor(index: number) {
  return index < 4 ? 0 : index < 10 ? 1 : index < 14 ? 2 : 3;
}
export const letter = (index: number) => String.fromCharCode(65 + index);
export function validPaper(value: string) {
  return /^(?:[1-9]|[1-4][0-9]|5[0-5])$/.test(value);
}

export type FinalScore = {
  paper: number; objective: number; writing: number | null; attemptId: string; submittedAt: string; pendingRegrade?: true;
  verifiedCredit?: { question: number; points: number };
};
// Storage keys, audio, API routes and saved links use permanent IDs. Only the visible order changes.
export const sourceCount = 15;
export const orderedPaperNumbers = Array.from({ length: 40 + sourceCount }, (_, i) =>
  i < sourceCount ? i + 41 : i - sourceCount + 1);
export const displayNumber = (paper: number) => paper > 40 ? paper - 40 : paper + sourceCount;
export const finalSet = (number: number) => number > 40 ? "source" : number <= 10 ? "listening" : number <= 20 ? "written" : number <= 30 ? "advanced" : "sprint";
// Only the source edition has questions with several separately entered blanks.
// Keep the same revision and attempt IDs so completed papers can be rechecked.
export const gradesByBlank = (paper: number) => finalSet(paper) === "source";
export function earned(mark: Explanation | undefined, points: number) {
  return mark?.awarded ?? (mark?.correct ? points : 0);
}
export function finalTotal(score: Pick<FinalScore, "paper" | "objective" | "writing">) {
  if (score.paper > 10) return score.objective;
  return score.writing === null ? null : score.objective + score.writing;
}
