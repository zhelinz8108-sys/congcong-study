import { courses, remedies, type Course } from "./catalogue";
import { mock } from "./mock";
import { diagnosis } from "./diagnosis";
import { comments, lenses } from "./writing";

export type ResponseData = {
  week: number;
  day: number;
  attempt: number;
  choice: number;
  text: string;
  recall: string;
  marks: number[];
  checks: boolean[];
  hints: number;
  seconds: number;
  reason: string;
  ratings: number[];
  lens: number;
  note: string;
};
export type Feedback = {
  quality: number;
  reason: string;
  notes: string[];
  timed: boolean;
};
export type Entry = {
  answer: ResponseData;
  feedback: Feedback;
  submittedAt: string;
};
export type Log = Record<string, Entry>;
export const code = (week: number, day: number, attempt = 0) =>
  [week, day, attempt].join("-");
export const initial = (
  week: number,
  day: number,
  attempt = 0,
): ResponseData => ({
  week,
  day,
  attempt,
  choice: -1,
  text: "",
  recall: "",
  marks: [],
  checks: [false, false],
  hints: 0,
  seconds: 0,
  reason: "",
  ratings: lenses.map(() => 0),
  lens: 6,
  note: "",
});
export const scale = [1, 3, 7, 21, 60, 90, 180];
export const maxRounds = [1, 1, 1, 3, 1, 16, 16, 1, 1, 7, 1];
export function last(log: Log, n: number, d: number) {
  let i = 0;
  while (i < maxRounds[d] && log[code(n, d, i)]) i++;
  return i ? log[code(n, d, i - 1)] : undefined;
}
function between(x: unknown, a: number, b: number): x is number {
  return typeof x === "number" && Number.isInteger(x) && x >= a && x <= b;
}
export function parseAnswer(body: unknown): ResponseData | null {
  if (!body || typeof body !== "object") return null;
  const {
    week,
    day,
    attempt,
    choice,
    text,
    recall,
    marks,
    checks,
    hints,
    seconds,
    reason,
    ratings,
    lens,
    note,
  } = body as ResponseData;
  if (
    !between(day, 0, 10) ||
    !between(
      week,
      0,
      (day === 8 ? diagnosis : day === 10 ? mock : courses).length - 1,
    ) ||
    !between(attempt, 0, maxRounds[day] - 1) ||
    !between(choice, -1, 2) ||
    !between(seconds, 0, 86400) ||
    !between(hints, 0, 2) ||
    !Array.isArray(ratings) ||
    ratings.length !== lenses.length ||
    ratings.some((x) => !between(x, 0, 2)) ||
    !between(lens, 0, lenses.length - 1) ||
    !Array.isArray(checks) ||
    checks.length !== 2 ||
    checks.some((b) => typeof b !== "boolean") ||
    !Array.isArray(marks) ||
    marks.length > 32 ||
    marks.some((i) => !between(i, 0, courses[week].pieces.length - 1)) ||
    typeof text !== "string" ||
    typeof recall !== "string" ||
    typeof note !== "string" ||
    typeof reason !== "string" ||
    text.length > 5000 ||
    recall.length > 80 ||
    note.length > 500 ||
    (text + recall + note).includes(String.fromCharCode(0)) ||
    (reason !== "" && !Object.hasOwn(remedies, reason))
  )
    return null;
  if ((day === 0 || day === 8) && !between(choice, 0, day === 0 ? 1 : 2))
    return null;
  if ([1, 5].includes(day) && !recall.trim()) return null;
  if (![0, 5, 8].includes(day) && !text.trim()) return null;
  if (day === 2 && !marks.length) return null;
  if (day === 3 && attempt > 0 && !note.trim()) return null;
  return {
    week,
    day,
    attempt,
    choice,
    text: text.trim(),
    recall: recall.trim(),
    marks: [...new Set(marks)],
    checks,
    hints,
    seconds,
    reason,
    lens,
    ratings,
    note: note.trim(),
  };
}
const normalize = (s: string) =>
  s
    .normalize("NFC")
    .toLowerCase()
    .replace(/[，。！？.!?\s]/gu, "");
export const recallOk = (a: ResponseData) =>
  normalize(a.recall) === normalize(courses[a.week].answer);
export function grade(a: ResponseData): Feedback {
  const w = courses[a.week],
    d = a.day;
  if (d === 9) return { quality: 0, notes: [], reason: a.reason, timed: false };
  const timed =
    (d === 10 || d === 4) &&
    a.seconds > 0 &&
    a.seconds <= 60 * (d === 10 ? mock[a.week].minutes : w.limit);
  const notes: string[] = [];
  let quality = a.checks.filter(Boolean).length,
    reason = a.reason;
  if (d === 8 || d === 0) {
    const ok = a.choice === (d === 8 ? diagnosis[a.week].key : w.correct);
    quality = ok ? 2 : 0;
    reason = ok ? "" : "需要示范";
    notes.push(
      ok ? "选对了。" : "再比较一次。",
      d === 8 ? diagnosis[a.week].why : w.method,
    );
  } else if (d === 5 || d === 1) {
    const correct = recallOk(a);
    notes.push(
      correct
        ? "回忆准确。"
        : "你写的是「" + a.recall + "」，对照「" + w.answer + "」逐字找差异。",
    );
    quality =
      Number(correct) * (d === 5 ? 2 : 1) +
      Number(d === 1 && a.checks.every(Boolean));
    if (!correct) reason = "记忆有误";
  }
  if (d === 2) {
    const match = a.marks.map((i) => w.pieces[i]);
    notes.push(
      "你标出了「" +
        match.join("…") +
        "」。" +
        (match.length === w.pieces.length && match.length > 1
          ? "试着只保留影响结论的词。"
          : "试试遮住这部分，你的回答还站得住吗？"),
    );
    if (normalize(a.text) === normalize(match.join(""))) {
      quality = Math.min(1, quality);
      reason = "说不清";
      notes.push(
        "目前只复述了标记内容。若题目要求解释，请另补一句它怎样支持答案。",
      );
    }
  }
  if (d === 2 && a.week === 0) {
    if (!a.marks.includes(1))
      notes.push("你还可以看看第二句。它说明谁的时间和地点发生了变化。");
    const items = ["四班", "周四", "三点", "花房"].filter(
      (s) => !a.text.includes(s),
    );
    if (items.length)
      notes.push(
        "原答中没直接出现「" +
          items.join("、") +
          "」。如果用了数字或其他说法，确认收信人也能看懂即可。",
      );
  }
  if (
    d === 3 &&
    w.skill === "W10" &&
    w.number === 8 &&
    /紧张|着急/.test(a.text)
  ) {
    notes.push(
      "这次要让读者猜心情。找出“紧张”或“着急”，试着换成手指、眼睛或脚尖的动作。",
    );
  }
  if (d === 3) {
    notes.push("本次看" + lenses[a.lens].join(" · "));
    notes.push(...comments(a.text, a.lens));
    a.ratings.forEach((score, i) => {
      if (score)
        notes.push(
          lenses[i][0] +
            (score === 2 ? " · 自评已做到" : " · 想再改一改。" + lenses[i][1]),
        );
    });
  }
  if (d === 10 && a.week === 4) notes.push(...comments(a.text, a.lens));
  if ((d === 4 || d === 10) && !timed) {
    reason = "时间不够";
    notes.push("本次保留作答，限时稳定性还有待验证。");
  }
  if (![0, 5, 8].includes(d)) {
    if (a.hints)
      notes.push("使用了 " + a.hints + " 次提示，下一次先独立试一遍。");
    if (!a.checks[0])
      notes.push("对照要求检查第一项，标出原答中回应问题的那一句。");
    if (!a.checks[1])
      notes.push("给原答补一处细节或理由，并说清它与判断的关系。");
    if (quality < 2 && !reason) reason = "待核对";
    if (reason) quality = Math.min(1, quality);
  }
  return { quality, reason, notes, timed };
}
export const forSkill = (log: Log, id: string) =>
  Object.values(log)
    .filter((e) => e.answer.day < 7 && courses[e.answer.week].skill === id)
    .sort((a, b) => Date.parse(a.submittedAt) - Date.parse(b.submittedAt));
export function mastery(rows: Entry[]) {
  const work = rows.filter(
    (e) =>
      ![5, 7, 8, 9, 10].includes(e.answer.day) &&
      !(e.answer.day === 3 && e.answer.attempt > 0),
  );
  const independent = (e: Entry) =>
    e.feedback.quality === 2 &&
    !e.answer.hints &&
    e.answer.text.trim().length >= 2;
  const attempts = work.filter((e) => [2, 3, 4, 6].includes(e.answer.day));
  const good = attempts.filter(independent);
  const recent = attempts.slice(-3);
  const kinds = new Set(good.map((e) => e.answer.day));
  let level = 0;
  if (work.some((e) => e.feedback.quality > 0)) level = 1;
  if (work.some((e) => e.answer.day > 0 && e.feedback.quality === 2)) level = 2;
  if (good.length) level = 3;
  if (kinds.has(2) && kinds.size >= 2 && recent.slice(-2).every(independent))
    level = 4;
  const span = good.length
    ? Date.parse(good.at(-1)!.submittedAt) - Date.parse(good[0].submittedAt)
    : 0;
  if (
    level === 4 &&
    span >= 7 * 86400000 &&
    kinds.has(6) &&
    good.some((e) => e.feedback.timed) &&
    recent.length === 3 &&
    recent.every(independent) &&
    good.length / attempts.length >= 0.75
  )
    level = 5;
  const reason = work.at(-1)?.feedback.reason;
  const weak = Boolean(reason && reason !== "待核对");
  if (weak) level = Math.min(level, 2);
  return {
    level,
    weak,
    total: work.length,
    good: good.length,
    tries: attempts.length,
  };
}
export function due(log: Log, w: Course, day: 5 | 6) {
  const previous =
    last(log, w.number, day) ?? log[code(w.number, day === 5 ? 1 : 2)];
  if (!previous) return;
  const a = previous.answer;
  const attempt = a.day === day ? a.attempt + 1 : 0;
  if (attempt >= maxRounds[day]) return;
  const wait =
    previous.feedback.quality < 2 || a.hints
      ? 1
      : scale[Math.min(attempt + (day === 6 ? 1 : 0), scale.length - 1)];
  return {
    week: w.number,
    day,
    attempt,
    at: Date.parse(previous.submittedAt) + wait * 86400000,
  };
}
export function placement(log: Log, domain: string, term: number) {
  const probes = diagnosis.flatMap((q, i) =>
    q.skill[0] === domain ? [{ q, record: log[code(i, 8)] }] : [],
  );
  if (probes.some((p) => !p.record)) return;
  const missed = probes.find((p) => !p.record.feedback.quality);
  const start = missed
    ? courses.find((w) => w.skill === missed.q.skill)
    : courses.find(
        (w) =>
          w.term >= term && w.skill[0] === domain && !log[code(w.number, 4)],
      );
  return {
    correct: probes.filter((p) => p.record.feedback.quality === 2).length,
    start: start ?? courses.findLast((w) => w.skill[0] === domain)!,
  };
}
