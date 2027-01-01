import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { catalogue } from "@/lib/english-term/detail/catalogue";
import { gradesByBlank, itemCount, letter, type Assessment, type EnglishPaper, type ExamSection, type Explanation } from "@/lib/english-finals";
import { examTargets } from "@/lib/english-focus";
import { sourceExam } from "./source";
export { sourceSummaries } from "./source";
import { writing } from "./writing";
import { listeningPictures } from "./pictures";
import sprint from "./sprint.json";
import written from "./written.json";
import times from "./times.json";

const lengths = [5, 5, 5, 5, 3, 7, 5, 5, 5, 5, 5, 5, 5, 5];
const points =  [1, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2];
// Fixed variants balance the 30 three-way questions on each paper (10 A, 10 B, 10 C).
const variants = [309, 194, 3634, 983, 556, 4644, 227, 1307, 652, 725];
// Question order is fixed across the printed edition, browser and grading API.
function arrange(seed: string, values: string[]) {
  if (values.length === 2 && values.includes("True") && values.includes("False")) return ["True", "False"];
  const output = [...values];
  const random = createHash("sha256").update(seed).digest();
  for (let i = output.length - 1; i > 0; i--) {
    const j = random[i] % (i + 1);
    [output[i], output[j]] = [output[j], output[i]];
  }
  return output;
}
function unpack(line: string, expected: number) {
  const fields = line.split("|").map(field => field.trim().replaceAll("\\n", "\n"));
  if (fields.length !== expected || fields.some(f => !f)) throw new Error("Malformed English exam field");
  return fields.map(field => field === "-" ? "" : field);
}

function source(filename: string) {
  const text = readFileSync(path.join(process.cwd(), "src/server/english-finals", filename + ".txt"), "utf8");
  const blocks = text.trim().split(/^#/m).slice(1);
  if (blocks.length !== writing.length) throw new Error("Missing papers in " + filename);
  return blocks.map((block, i) => {
    const [number, ...parts] = block.trim().split(/^@/m);
    if (Number(number) !== i + 1) throw new Error("Out of order paper in " + filename);
    return parts.map(part => part.trim().split(/\r?\n/).filter(line => line.trim()));
  });
}
const collections = ["listening", "language", "dialogue", "reading"].map(source);
export const summaries = writing.map(({ title, focus }, index) => ({ number: index + 1, title, focus }));

function parse(number: number) {
  const i = number - 1;
  const { task, targets, model, tip, point } = writing[i];
  const scripts: string[] = [];
  const key: Omit<Explanation, "correct">[] = [];
  const sections = collections.flatMap(group => group[i]).map(([header, ...rows], section): ExamSection => {
    if (lengths[section] !== rows.length) throw new Error("Wrong section length: " + number + "/" + section);
    const matching = section === 9;
    const [title, second, third, script] = unpack(header, matching ? 3 : 4);
    const passage = matching ? second : third;
    const instruction = matching ? "从六个选项中选出五个补全对话，每项限用一次。" : second;
    const bank = matching ? arrange(number + "/dialogue", [...rows.map(row => unpack(row, 3)[1]), third]) : [];
    scripts.push(matching ? "" : script);
    const questions = rows.map((row, index) => {
      const id = key.length + 1;
      const parts = unpack(row, matching ? 3 : 5);
      const [ref, stem, raw, why, audio] = matching
        ? [parts[0], "第 " + (index + 1) + " 空", parts[1], parts[2], ""] : parts;
      const [unit, lesson] = ref.split(".").map(Number);
      const topic = catalogue[unit - 1]?.points[lesson - 1];
      if (!topic || !/^[1-8]\.\d\d$/.test(ref)) throw new Error("Unknown English topic " + ref);
      const fill = raw.startsWith("=");
      const values = (fill ? raw.slice(1) : raw).split("~").map(v => v.trim());
      const options = matching ? bank.map((_, n) => letter(n)) : fill ? [] : arrange(number + "/" + variants[i] + "/" + id, values);
      const answers = matching ? [letter(bank.indexOf(raw))] : fill ? values : [values[0]];
      key.push({ answers, why, point: ref, lesson: topic.title, script: audio });
      const pictures = section === 1 ? listeningPictures(number, id, options) : undefined;
      return { id, stem, options, points: points[section], ...(pictures && { pictures }) };
    });
    return { title, instruction, passage, bank, questions };
  });
  if (sections.length !== lengths.length || key.length !== itemCount) throw new Error("Incomplete exam " + number);
  const paper: EnglishPaper = { ...summaries[i], task, targets, times: times[i], sections };
  return { paper, key, solution: { model, tip, point, scripts } };
}
// Only send the prompts and options to the student. Keys, explanations and
// lesson links stay on the server until submission or explicit answer review.
function parseWritten({ number, title, focus, sections }: typeof written.papers[number] | typeof sprint.papers[number]) {
  const edition = number > 30 ? sprint : written;
  const key: Omit<Explanation, "correct">[] = [];
  const paper: EnglishPaper = { number, title, focus,
    sections: sections.map(({ passage, items }, i) => ({
      title: edition.names[i], instruction: edition.instructions[i], passage, bank: [],
      questions: items.map(item => {
        const { id, ref, stem, answer, why, options } = item;
        const also = "also" in item ? item.also : "";
        const [otherUnit, otherPoint] = also.split(".").map(Number);
        const related = also ? { point: also, lesson: catalogue[otherUnit - 1].points[otherPoint - 1].title } : undefined;
        const [unit, n] = ref.split(".").map(Number);
        key.push({ answers: [answer], why, point: ref, related, lesson: catalogue[unit - 1].points[n - 1].title, script: "" });
        return { id, stem, options, points: edition.points[i] };
      }),
    })),
  };
  return { paper, key, solution: { scripts: [], model: "", tip: "", point: "" } };
}
const papers = [...summaries.map(s => parse(s.number)), ...written.papers.map(parseWritten), ...sprint.papers.map(parseWritten)];
export function getPaper(number: number) {
  return number > 40 ? sourceExam(number).paper : papers[number - 1].paper;
}
const normal = (text: string) => text.normalize("NFKC").toLowerCase().replace(/[‘’]/g, "'")
  .replace(/\s+/g, " ").trim().replace(/[.!?。]+$/, "").trim();

function gradeBlanks(response: string, answers: string[], count: number, points: number) {
  const parts = response.split("|").map(normal);
  let blanks = Array<boolean>(count).fill(false);
  let hits = 0;
  // Preserve empty positions. Use the best matching accepted sentence so that
  // incompatible alternatives cannot be combined into a perfect answer.
  for (const answer of answers) {
    const expected = answer.split("|").map(normal);
    if (expected.length !== count || expected.some(part => !part)) throw new Error("Invalid blank key");
    const matches = expected.map((part, i) => parts.length <= count && parts[i] === part);
    const matched = matches.filter(Boolean).length;
    if (matched > hits) {
      hits = matched;
      blanks = matches;
    }
  }
  return { correct: hits === count, blanks, awarded: points * hits / count };
}

export function assess(number: number, responses: string[]): Assessment {
  const { paper, key, solution } = number > 40 ? sourceExam(number) : papers[number - 1];
  const questions = paper.sections.flatMap(section => section.questions);
  const perBlank = gradesByBlank(number);
  let score = 0;
  const marks = key.map((entry, index) => {
    const question = questions[index];
    if (perBlank && !question.options.length) {
      const count = question.stem.match(/_{3,}/g)?.length ?? 0;
      if (count > 1) {
        const mark = gradeBlanks(responses[index], entry.answers, count, question.points);
        score += mark.awarded;
        return { ...entry, ...mark };
      }
    }
    const given = entry.source && !questions[index].options.length
      ? responses[index].split("|").map(normal).join(" | ") : responses[index];
    const correct = entry.answers.some(answer => questions[index].options.length
      ? given === answer : normal(given) === normal(answer));
    if (correct) score += questions[index].points;
    if (entry.source) return { ...entry, correct };
    const [unit, point] = entry.point.split(".").map(Number);
    const category = catalogue[unit - 1].points[point - 1].category;
    return { ...entry, correct, ...(!correct ? { focus: examTargets(number, index + 1, entry.point, category, questions[index].stem) } : {}) };
  });
  return { marks, score, ...solution, ...(perBlank && { perBlank }) };
}
