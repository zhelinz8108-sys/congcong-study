// No teacher materials or learner records required. For the nine closed forms
// the private print worker repeats the checks using the actual descriptors.
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { blueprint, sourceQuestion, sourceKey, verifySourcePaper } from "./compile-source-finals.mjs";
import { loadHolidayTestModule as load } from "./holiday-math-test-utils.mjs";
const { examTitle, finalExamOrder, examAtRoute, examEdition }=await load("src/lib/math-final-exams.ts");
const { isRetiredBankQuestion }=await load("src/server/grade6-bank/retired-duplicates.ts");
const byId=items=>new Map(items.map(q=>[q.id,q]));
const raw=byId(JSON.parse(await readFile("content/grade6-bank/questions.public.json","utf8")));
const native=byId(JSON.parse(await readFile("content/grade6-bank/questions.native.public.json","utf8")).questions);
const ids=blueprint.flatMap(row=>row.slice(1));
assert.equal(blueprint.length,50);
assert.equal(new Set(ids).size,200);
assert.equal(new Set(blueprint.map(row=>row[0])).size,50);
assert.equal(new Set(finalExamOrder).size,44);
assert.deepEqual(finalExamOrder.slice(5,11),[6,41,42,43,44,7]);
for(let n=1;n<=44;n++) {
  assert.equal(examAtRoute(String(n)),finalExamOrder[n-1]);
  assert.ok(!examTitle(n).includes("undefined"));
  if(n>6 && n<=40)for(const edition of ["4","5"])assert.equal(examAtRoute(String(n),edition),n);
  if(n>10&&n<=30)assert.equal(examAtRoute(String(n),"original"),n);
}
assert.equal(examAtRoute("45"),null);
assert.equal(examAtRoute("41","5"),null);
// The same problem can occur under different source IDs with minor edits.
// Flag repeated numeric choice sets and repeated groups of diagrams for review.
const signatures=new Map();
function checkUnique(key,id) {
  assert.ok(!signatures.has(key), "Check possible duplicate: "+signatures.get(key)+" / "+id);
  signatures.set(key,id);
}
const papers=[];
for(let k=1;k<=4;k++) {
  assert.equal(examEdition(40+k),6);
  const questions=[], keys=[], chapters=new Set(), difficulty=[0,0,0,0];
  const stems=[];
  for (const [i,row] of blueprint.entries()) {
    const id=row[k];
    assert.ok(!isRetiredBankQuestion(id));
    const q={...raw.get(id),...native.get(id)};
    const original=JSON.stringify(q.native.blocks);
    stems.push(original);
    const diagrams=q.native.blocks.filter(b=>b.type==="diagram").map(b=>JSON.stringify(b.shapes)).sort();
    if(diagrams.length) checkUnique("figures:"+JSON.stringify(diagrams),id);
    if (i<25 && q.inputs[0].kind==="choice") {
      const body=JSON.stringify(q.native.blocks.filter(b=>b.type==="paragraph")).normalize("NFKC");
      const numbers=body.match(/\d+(?:\.\d+)?/g)??[];
      if(numbers.length>=4) checkUnique("choice:"+numbers.join(","),id);
    }
    chapters.add(q.chapter);
    difficulty[q.difficulty-1]++;
    if (i<25 && q.inputs[0].kind!=="choice") {
      q.native.blocks=q.native.blocks.flatMap(b=>b.type==="drawing"?[{type:"diagram",viewBox:b.viewBox,label:b.label,shapes:b.shapes}]:b.type==="diagram"?[b]:b.type==="paragraph"?[{...b,content:b.content.map(v=>v.type==="blank"?{type:"text",value:"□"}:v)}]:[]);
      q.inputs=[{id:"result-choice",label:"测试用选择",kind:"choice",choices:["A","B","C","D"]}];
      q.native.blocks.push({type:"response",fieldId:q.inputs[0].id});
      q.resultAssessment="closed-v1";
    }
    q.resultInputIds=q.inputs.slice(0,i<25?1:undefined).map(f=>f.id);
    const question=sourceQuestion(q,i);
    const rules=q.resultInputIds.map((id,j)=>({id,expected:[q.inputs[j].choices?.[0]??"1"]}));
    const teaching={detailedSolution:{steps:[{title:"测试",content:"测试"}],answerSummary:"测试",pitfalls:[]}};
    keys.push(sourceKey(q,question,{rules},teaching));
    questions.push(question);
  }
  for (let n=1;n<=7;n++)assert.ok(chapters.has(n));
  const text=stems.join(" ");
  for (const re of [/倒数/,/二进制/,/黄金/,/收费|阶梯/,/跑道|运动场|跑步锻炼/,/数对/,/偏/,/比例尺/,/放大/,/保留|精确/,/圆环|鹅卵石|环形/,/周长/,/面积/,/解方程|解比例/])assert.ok(re.test(text),k+" "+re);
  assert.equal(difficulty[0],9);
  assert.ok([28,29].includes(difficulty[2]+difficulty[3]));
  const paper={questions,keys};
  verifySourcePaper(paper);
  const blanks=questions.slice(25).flatMap(q=>q.fields).length;
  assert.ok([36,37].includes(blanks));
  console.log("Paper",k+6,"difficulty",difficulty,"written fields",blanks,"choice",25);
  papers.push(paper);
}
if(process.argv.includes("--print")) {
  const { withPrintPage }=await import("./print-math-choice-finals.mjs");
  await withPrintPage(async render=>{
    for(const [i,paper] of papers.entries()) {
      const bytes=await render(paper,41+i,false);
      assert.equal(bytes.subarray(0,5).toString(),"%PDF-");
      if(process.env.SOURCE_TEST_OUTPUT)await writeFile(process.env.SOURCE_TEST_OUTPUT+"/test-"+i+".pdf",bytes);
    }
  });
}
