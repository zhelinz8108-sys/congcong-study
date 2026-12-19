// Runs on public prompts only. No grading keys or database are needed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { loadHolidayTestModule as load } from "./holiday-math-test-utils.mjs";

const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const json = file => JSON.parse(read(file));
const drawing = await load("src/lib/position-diagrams.ts");
const { bankPositionDiagram } = await load("src/lib/position-bank.ts");
const { holidayPositions, workbookPositions } = await load("src/lib/position-holiday.ts");
const { MATH_GRADE_SIX_QUESTIONS_BY_UNIT: units } = await load("src/lib/math-grade-six-question-bank.ts");

const require = createRequire(import.meta.url);
const figure = {};
const code = ts.transpileModule(read("src/components/position-figure.tsx"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
}).outputText;
new Function("exports", "require", code)(figure, name => {
  if (name.endsWith(".css")) return { default: {} };
  if (name === "../lib/position-diagrams") return drawing;
  return require(name);
});

const rendered = new Set();
function check(id, diagram) {
  assert.ok(diagram, "Missing diagram for " + id);
  assert.ok(!rendered.has(id), "Duplicate diagram for " + id);
  rendered.add(id);
  const plots = [diagram, diagram.compareWith].filter(Boolean);
  for (const plot of plots) {
    if (plot.kind !== "grid") continue;
    const { min: [x0,y0] = [0,0], columns, rows, points, traces = [], blocked = [] } = plot;
    for (const [x, y] of [...points, ...blocked, ...traces.flatMap(t => t.points)]) {
      assert.ok(x >= x0 && x <= columns && y >= y0 && y <= rows, id + " outside grid");
    }
  }
  const html = renderToStaticMarkup(createElement(figure.PositionFigure, { diagram }));
  assert.equal(html.match(/<svg /g)?.length, plots.length, id);
  assert.match(html, /role="img" aria-label="[^"]+"/, id);
  assert.doesNotMatch(html, /NaN|Infinity|undefined|正确答案|解析|answerIndex|<script/, id);
}

const original = json("content/grade6-bank/questions.public.json").filter(q => q.chapter === 7);
const natives = new Map(json("content/grade6-bank/questions.native.public.json").questions.map(q => [q.id, q.native]));
assert.equal(original.length, 149);
for (const { id } of original) {
  const existing = natives.get(id).blocks.some(b => b.type === "diagram" || b.type === "drawing");
  if (existing) assert.equal(bankPositionDiagram(id), undefined, id);
  else check(id, bankPositionDiagram(id));
}
assert.equal(rendered.size, 51);
const extension = json("content/math-extension/questions.public.json").questions.filter(q => q.chapter === 7);
assert.equal(extension.length, 100);
for (const q of extension) {
  const d = bankPositionDiagram(q.id);
  check(q.id, d);
  checkCoordinates(q.id, q.prompt, d);
}
function checkCoordinates(id, prompt, diagram) {
  if (diagram.kind !== "grid" || diagram.seats) return;
  const given = [diagram, diagram.compareWith].filter(Boolean).flatMap(g =>
    [...g.points, ...(g.blocked ?? []), ...(g.traces ?? []).flatMap(t => t.points)]);
  for (const [,x,y] of prompt.normalize("NFKC").matchAll(/\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/g)) {
    assert.ok(given.some(p => p[0] === +x && p[1] === +y), id + " missing (" + x + "," + y + ")");
  }
}
const holiday = json("src/server/holiday-math-700/questions.public.json");
for (const q of holiday) {
  const d = holidayPositions[q.id];
  if (q.diagram) assert.equal(d, undefined, q.id);
  else if (q.chapter_id === "CH07" || d) check(q.id, d);
}
for (const s of json("src/data/national-day-math.json").sections) {
  for (const q of s.blocks) if (q.question && (s.id === "u7" || workbookPositions[q.id])) check(q.id, workbookPositions[q.id]);
}
for (const [unit, questions] of Object.entries(units)) {
  for (const q of questions) {
    if (unit === "unit-7" || /数对|坐标|北偏|东偏/.test(q.prompt) || q.diagram) {
      check(q.id, q.diagram);
      checkCoordinates(q.id, q.prompt, q.diagram);
    }
  }
}
assert.equal(rendered.size, 352);
assert.equal(bankPositionDiagram("MX-6-201"), undefined);
assert.deepEqual(bankPositionDiagram("MX-7-203").points, [[7,4,"书"]]);
assert.equal(bankPositionDiagram("MX-7-211").columnScale, 2);
assert.equal(bankPositionDiagram("MX-7-231").compareWith.reverseColumns, true);
assert.deepEqual(bankPositionDiagram("MX-7-231").compareWith.points, [[10,0,"广场"]]);
assert.deepEqual(bankPositionDiagram("MX-7-256").points.map(p => p[2]), ["A","B","C"]);
assert.deepEqual(bankPositionDiagram("MX-7-278").points.slice(2), [[5,2,"桥"],[5,8,"桥"]]);
assert.deepEqual(bankPositionDiagram("MX-7-202").rays.map(r => r.heading), [28,118]);
assert.deepEqual(drawing.examPositionGrid("点 <b>A</b>（2，5）、B(6, 1) 的中点坐标是？").points, [[2,5,"A"],[6,1,"B"]]);
assert.equal(drawing.examPositionGrid("电影院的座位号为（4，2）"), undefined);
assert.equal(drawing.examPositionGrid("计算（1，2）两组数据的平均值。"), undefined);
const { positionForPrompt: position } = await load("src/lib/math-position-prompt.ts");
for (const [i, [direction, heading]] of [
  ["北偏东", 30], ["北偏西", -30], ["南偏东", 150], ["南偏西", 210],
  ["东偏南", 120], ["东偏北", 60], ["西偏北", 300], ["西偏南", 240],
].entries()) {
  const d = position("公园在学校的" + direction + "<b>30</b>&deg;方向，距离 600 米。学校在公园的什么方向？");
  assert.equal(d.origin, "学校");
  assert.equal(d.rays[0].label, "公园");
  assert.equal(d.rays[0].heading, heading);
  assert.equal(d.rays.length, 1);
  assert.match(d.caption, /600米/);
  check("bearing" + i, d);
}
const hike = position("从A先向东走0.3千米到B，再向北走400米到C。");
assert.equal(hike.kind, "route");
assert.deepEqual(hike.points.at(-1).map(x => typeof x === "number" ? Math.round(x) : x), [300,400,"C"]);
check("hike", hike);
const both = position("超市在医院正西方向200米，公园在医院北偏西45°方向300米。");
assert.deepEqual(both.rays.map(r => r.length), [2/3,1]);
check("compass", both);
assert.equal(position("灯塔在船的北偏东（ ）°方向。").rays.length, 0);
assert.equal(position("比例尺是 1∶6000，图上距离 3 厘米。").north, false);
assert.equal(position("求半径为 3 的圆的面积。"), undefined);
assert.equal(position("向右平移后，三角形的面积是多少？"), undefined);
assert.equal(position("先算乘除，再算加减。"), undefined);
console.log("Position diagrams passed for 352 prompts. The 126 existing chapter figures and drawing exercises remain intact.");
