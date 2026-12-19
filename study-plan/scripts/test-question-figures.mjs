// Render the actual React component for every public prompt. No answer key,
// personal record, storage service or online session is required.
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve, dirname } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { appRoot, loadHolidayTestModule as load } from "./holiday-math-test-utils.mjs";
import { auditExamFigures } from "./check-math-final-exams.mjs";

const require = createRequire(import.meta.url);
const modules = new Map();
const read = file => readFileSync(resolve(appRoot,file), "utf8");
const json = file => JSON.parse(read(file));
function component(file) {
  if (modules.has(file)) return modules.get(file);
  const exports = {};
  const code = ts.transpileModule(read(file), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  new Function("exports","require",code)(exports, name=>{
    if (name.endsWith(".css")) return { default: {figure:"figure"} };
    if (!name.startsWith(".")) return require(name);
    const base = resolve(appRoot, dirname(file), name);
    return component(base+(existsSync(base+".tsx")?".tsx":".ts"));
  });
  modules.set(file,exports);
  return exports;
}
const {QuestionFigure} = component("src/components/question-figure.tsx");
const render = props => renderToStaticMarkup(createElement(QuestionFigure,props));
const {bankPositionDiagram} = await load("src/lib/position-bank.ts");
const {holidayPositions,workbookPositions} = await load("src/lib/position-holiday.ts");
const bySource = {}, byKind = {};
const required = /圆柱|圆锥|正方体|长方体|圆环|圆周|三角形|正方形|长方形|平行四边形|梯形|扇形|半圆|车轮|跑道|比例尺|折线统计图|圆形|半径|直径/;
function check(source, id, stem, existing, position, native) {
  const counts = bySource[source] ??= {total:0,original:0,position:0,added:0};
  counts.total++;
  if (existing) {
    counts.original++;
    if (native) assert.equal(render({stem,id,native}),"");
    return;
  }
  if (position) { counts.position++; return; }
  const html = render({stem,id,native});
  const kind = /data-(?:math|position)-diagram="([^"]+)"/.exec(html)?.[1];
  if (!html) {
    if (required.test(stem) && !/自编一道|最容易混淆/.test(stem)) assert.fail("Missing figure for "+id);
    return;
  }
  assert.ok(kind,id);
  assert.equal(html.match(/<svg /g)?.length,1,id);
  assert.match(html,/role="img" aria-label="[^"]+"/,id);
  assert.doesNotMatch(html,/NaN|Infinity|undefined|正确答案|解析|answerIndex|<script/,id);
  assert.match(html,/type="button"[^>]*aria-label="放大示意图"/,id);
  counts.added++;
  byKind[kind]=(byKind[kind]??0)+1;
}
const natives = new Map(json("content/grade6-bank/questions.native.public.json").questions.map(q=>[q.id,q.native]));
for (const q of json("content/grade6-bank/questions.public.json")) {
  const n = natives.get(q.id);
  const stem = n.blocks.filter(b=>b.type==="paragraph").map(b=>b.content.map(x=>x.type==="text"?x.value:"□").join("")).filter(t=>!/^\s*[A-F][．.、]/.test(t)).join(" ");
  check("bank",q.id,stem,n.blocks.some(b=>b.type==="diagram"||b.type==="drawing"),bankPositionDiagram(q.id),n);
}
for (const q of json("content/math-extension/questions.public.json").questions) check("extension",q.id,q.prompt,false,bankPositionDiagram(q.id));
for (const q of json("src/server/holiday-math-700/questions.public.json")) check("holiday",q.id,q.stem,q.diagram,holidayPositions[q.id]);
for (const s of json("src/data/national-day-math.json").sections) for (const q of s.blocks) {
  if (q.question) check("workbook",q.id,q.question,false,workbookPositions[q.id]);
}
const {MATH_GRADE_SIX_QUESTIONS_BY_UNIT:units}=await load("src/lib/math-grade-six-question-bank.ts");
for (const q of Object.values(units).flat()) check("six",q.id,q.prompt,false,q.diagram);
const {generateMathQuestions} = await load("src/lib/math-generated-practice.ts");
for (let u=1;u<=8;u++) for (const d of ["medium","hard","super"]) {
  for (const q of generateMathQuestions("unit-"+u,d)) check("five","g5-"+q.id,q.prompt);
}
const {MATH_GRADE_FIVE_UNITS:lessons}=await load("src/lib/math-grade-five.ts");
let example = 0;
for (const unit of lessons) for (const point of unit.points) for (const q of point.details.examples) {
  check("examples","lesson-"+(++example),q.question);
}
console.log("Question illustrations",JSON.stringify({bySource,byKind}));
assert.equal(render({stem:"直接写出得数 38×6。"}),"");
assert.equal(render({stem:"交换两个因数的位置，积会怎样？"}),"");
assert.equal(render({stem:"鱼缸中有红金鱼和黑金鱼共32条。"}),"");
assert.match(render({stem:"从学校先向东，再向北，最后到公园。"}),/data-position-diagram="route"/);
assert.match(render({stem:"小圆家客厅长8米、宽4米，需要正方形地砖多少块？"}),/data-math-diagram="rectangle"/);
assert.match(render({stem:"圆柱和圆锥等底等高。"}), /data-math-diagram="cylinder-cone"/);
assert.match(render({stem:"三角形底12厘米，高8厘米，面积是多少？"}),/12厘米/);
assert.match(render({stem:"半径为6厘米的圆，直径是多少？"}),/6厘米/);
assert.doesNotMatch(render({stem:"半径为6厘米的圆，直径是多少？"}),/12厘米/);
assert.match(render({stem:"一个长方体长8cm，宽6cm，高5cm。"}),/8cm.*6cm.*5cm/);
assert.match(render({stem:"统计图，1月15，2月?，3月21。"}),/虚线处的数据待求/);

// Original artwork, interactive drawings and submitted feedback are distinct.
const entry = (id,stem,body) => '<li id="q'+id+'"><div class="exam-stem">'+stem+'</div>'+body+'<div class="exam-inputs"></div><section><svg/></section></li>';
const sheet = entry(1,"北偏东30°",render({stem:"北偏东30°"}))+entry(2,"圆锥","")+entry(3,"坐标","<svg></svg>")+
  entry(4,"行走路线","")+Array.from({length:46},(_,i)=>entry(i+5,"8×2","")).join("");
const audit = auditExamFigures(sheet,1);
assert.ok(audit.original===1&&audit.compass===1&&audit.pending===1&&audit.missing===1);
