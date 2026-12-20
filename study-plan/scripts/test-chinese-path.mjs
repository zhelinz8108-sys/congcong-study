import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { loadHolidayTestModule as load } from "./holiday-math-test-utils.mjs";
const unit = (file) => load("src/lib/chinese-path/" + file + ".ts");
const { courses, skills, bySkill, days, assignment, domains, bookTask } =
  await unit("catalogue");
const { cases } = await unit("weeks"),
  { semesters } = await unit("semesters"),
  { diagnosis } = await unit("diagnosis"),
  { memory } = await unit("memory");
const { grade, initial, code, mastery, parseAnswer, due, placement } =
  await unit("records");
const { comments, lenses, comparison } = await unit("writing");
const { names } = await unit("skills");
const { dedicatedProgressScope } = await load(
  "src/lib/immutable-progress-policy.ts",
);
assert(dedicatedProgressScope("chinese:path:v1"));
const original = { R: 18, A: 12, W: 30, L: 12, E: 10, C: 10 };
for (const [prefix, count] of Object.entries(original))
  for (let i = 1; i <= count; i++)
    assert(names[prefix + String(i).padStart(2, "0")]);
assert.equal(
  Object.values(original).reduce((a, b) => a + b),
  92,
);
assert.equal(semesters.length, 10);
assert.equal(cases.length, 10);
assert.equal(skills.length, 113);
assert.equal(courses.length, 180);
assert.equal(courses.filter((w) => w.project).length, 30);
assert.equal(lenses.length, 14);
assert.equal(
  parseAnswer({ ...initial(0, 3), text: "文章" }).ratings.length,
  14,
);
assert.equal(
  parseAnswer({ ...initial(0, 3), ratings: [9], text: "文字" }),
  null,
);
assert(
  grade({
    ...initial(0, 3),
    text: "试试。",
    ratings: lenses.map(() => 1),
  }).notes.some((n) => n.includes("修改能力")),
);
assert.equal(diagnosis.length, 12);
const output = [
  "# 五年课程索引",
  "",
  "每个单元六周。周一至周五为学习顺序，可自行顺延。每天默认 25 分钟，周末选读 45 分钟。练习编号从 0 开始，依次为全程周序、任务序、版本序。",
  "",
];
for (const [i, s] of semesters.entries()) {
  assert(
    s.goal &&
      s.book &&
      s.parts.length === 3 &&
      s.compare &&
      s.question &&
      s.connection &&
      s.project,
  );
  assert.equal(memory[i].length, 18);
  assert.equal(cases[i].split("\n").length, 18);
  for (const r of cases[i].split("\n")) assert.equal(r.split("|").length, 9);
  const rows = courses.filter((w) => w.term === i);
  assert.equal(rows.length, 18);
  const list = (items) =>
    [...new Set(items.map((w) => w.skill))].join("、") || "本期集中迁移";
  output.push(
    "## " + s.name + " · " + s.title,
    "",
    s.goal + "。" + s.project + "。",
    "",
    "新学 " +
      list(rows.filter((w) => bySkill[w.skill].first.number === w.number)) +
      "。强化 " +
      list(rows.filter((w) => bySkill[w.skill].first.number !== w.number)) +
      "。",
    "",
    "教材联读线索（须核手中版本）　" + s.connection,
    "",
    "《" +
      s.book +
      "》" +
      s.question +
      " " +
      s.parts.join(" → ") +
      "。" +
      s.compare +
      "。",
    "",
    "|周与主技能|第一天 · 方法和辨析|第二天 · 回忆并改写例题|第三天 · 换材料|第四天 · 习作|第五天 · 计时作答|",
    "|---|---|---|---|---|---|",
  );
  for (const w of rows) {
    assert.equal(w.level, Math.floor(i / 2) + 1);
    assert.equal(w.number, i * 18 + w.week - 1);
    assert.equal(w.checkpoint !== undefined, true);
    assert(
      w.pieces.length &&
        w.criteria.length === 2 &&
        w.correct >= 0 &&
        w.correct <= 1,
    );
    assert.equal(w.pieces.join(""), w.transfer);
    assert.notEqual(w.weak, w.model);
    assert(bookTask(w).every(Boolean));
    for (let d = 0; d <= 7; d++)
      assert(
        assignment(w, d).every((t) => t?.trim()),
        w.title + " " + days[d],
      );
    assert(grade({ ...initial(w.number, 0), choice: w.correct }).quality === 2);
    assert(
      grade({ ...initial(w.number, 0), choice: 1 - w.correct }).quality === 0,
    );
    assert(grade({ ...initial(w.number, 5), recall: w.answer }).quality === 2);
    assert(grade({ ...initial(w.number, 5), recall: "。" }).quality === 0);
    output.push(
      "|" +
        [
          w.week + " · " + w.skill + " " + names[w.skill],
          w.title + "　" + w.method,
          w.cue,
          w.transfer,
          w.write,
          w.checkpoint +
            " · " +
            w.limit +
            " 分钟　" +
            w.timed.replaceAll("\n", " "),
        ].join("|") +
        "|",
    );
  }
  output.push("");
}
for (const field of [
  "title",
  "scene",
  "method",
  "transfer",
  "write",
  "timed",
  "cue",
])
  assert.equal(new Set(courses.map((w) => w[field])).size, 180, field);
output.push(
  "## 技能目录",
  "",
  "沿用原始编号。先修项都在首次教学之前出现。熟练时间是本课程的复测目标。",
  "",
  "|技能|领域|建议首学|目标|先修|后续|课程与课堂验收|",
  "|---|---|---|---|---|---|---|",
);
for (const s of skills) {
  assert(s.lessons.length > 0);
  for (const id of s.requires) {
    assert(bySkill[id].first.number < s.first.number, s.id);
    assert(bySkill[id].next.includes(s.id));
  }
  assert(!s.lessons.slice(1).some((w) => w.requires.length));
  output.push(
    "|" +
      [
        s.id + " " + s.name,
        domains[s.id[0]],
        s.first.placement,
        s.target,
        s.requires.join("、") || "起点",
        s.next.join("、") || "综合运用",
        s.lessons.map((w) => w.title).join("、") +
          "。" +
          s.first.criteria.join("，"),
      ].join("|") +
      "|",
  );
}
for (const k in domains)
  assert.equal(diagnosis.filter((q) => q.skill[0] === k).length, 2);
const entry = (day, patch = {}, time = 0) => {
  const answer = {
    ...initial(0, day),
    checks: [true, true],
    text: "周四三点到花房，通知四班。",
    seconds: 40,
    marks: [0],
    ...patch,
  };
  return {
    answer,
    feedback: grade(answer),
    submittedAt: new Date(time * 86400000).toISOString(),
  };
};
const log = {};
for (const [i, q] of diagnosis.entries()) {
  assert(
    bySkill[q.skill] &&
      q.options[q.key] &&
      q.why &&
      new Set(q.options).size === 3,
  );
  log[code(i, 8)] = entry(8, {
    week: i,
    choice: i === 0 ? (q.key + 1) % 3 : q.key,
  });
}
assert.equal(placement(log, "R", 4).start.number, 0);
assert.equal(placement(log, "A", 4).correct, 2);
assert.equal(placement(log, "A", 4).start.term, 4);
assert.equal(mastery([]).level, 0);
assert.equal(mastery([entry(0, { choice: courses[0].correct })]).level, 1);
assert.equal(mastery([entry(2, { hints: 1 })]).level, 2);
assert.equal(mastery([entry(2)]).level, 3);
const first = [entry(2), entry(3), entry(4)];
assert.equal(mastery(first).level, 4);
assert.equal(mastery([...first, entry(6, {}, 3)]).level, 4);
assert.equal(mastery([...first, entry(6, {}, 8)]).level, 5);
assert(
  mastery([
    ...first,
    entry(6, { checks: [false, false], reason: "没审清题" }, 9),
  ]).weak,
);
assert.equal(due({ [code(0, 2)]: first[0] }, courses[0], 6).at, 3 * 86400000);
assert.equal(
  due({ [code(0, 1)]: entry(1, { recall: "错" }) }, courses[0], 5).at,
  86400000,
);
for (const a of [
  null,
  {},
  initial(-1, 2),
  initial(0, 4),
  { ...initial(0, 3), text: "a".repeat(5100) },
  { ...initial(0, 2), text: "答", marks: [120] },
  { ...initial(0, 0), choice: 3 },
])
  assert.equal(parseAnswer(a), null);
assert(parseAnswer({ ...initial(0, 3), text: "一句话。" }));
assert.equal(comments("非常开心。\n门开了。", 0).length, 2);
assert(comparison("门开了。", "门关了。").includes("第 2 字"));
const { mock } = await unit("mock");
assert.equal(mock.length, 5);
assert.equal(
  mock.reduce((n, x) => n + x.minutes, 0),
  95,
);
for (const [week, m] of mock.entries()) {
  assert(
    bySkill[m.skill] &&
      m.material &&
      m.prompt &&
      m.key &&
      m.criteria.length === 2,
  );
  assert(parseAnswer({ ...initial(week, 10), text: "测试作答" }));
}
const { recheck } = await unit("recheck");
assert.deepEqual(Object.keys(recheck).sort(), Object.keys(names).sort());
for (const skill of skills) {
  const [q, , key] = assignment(skill.first, 6);
  assert(q && key && q !== skill.first.transfer);
}
assert.equal(entry(6, { checks: [false, false] }).feedback.reason, "待核对");
if (process.argv.includes("--report")) {
  const folder = new URL("../../docs/chinese-path/", import.meta.url);
  mkdirSync(folder, { recursive: true });
  writeFileSync(new URL("COURSE.md", folder), output.join("\n") + "\n");
}
console.log(
  "Chinese path verified: 10 semesters, 180 weeks, 900 learning activities, 113 skills, 30 integrated tasks, 12 probes. Progress rules passed.",
);
