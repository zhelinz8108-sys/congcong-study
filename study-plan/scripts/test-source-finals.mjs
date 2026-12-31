// No teacher materials or learner records required. For the closed forms
// the private print worker repeats the checks using the actual descriptors.
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { blueprint, sourceQuestion, sourceKey, appendFollowup, verifySourcePaper } from "./compile-source-finals.mjs";
import { loadHolidayTestModule as load } from "./holiday-math-test-utils.mjs";
const { examTitle, finalExamOrder, examAtRoute, examEdition }=await load("src/lib/math-final-exams.ts");
const { applyBankResultDescriptor }=await load("src/server/grade6-bank/result-descriptor.ts");
const { isRetiredBankQuestion }=await load("src/server/grade6-bank/retired-duplicates.ts");
const byId=items=>new Map(items.map(q=>[q.id,q]));
const raw=byId(JSON.parse(await readFile("content/grade6-bank/questions.public.json","utf8")));
const native=byId(JSON.parse(await readFile("content/grade6-bank/questions.native.public.json","utf8")).questions);
const ids=blueprint.flatMap(row=>row.slice(1));
assert.equal(blueprint.length,50);
assert.equal(new Set(ids).size,600);
assert.equal(new Set(blueprint.map(row=>row[0])).size,50);
assert.equal(new Set(finalExamOrder).size,52);
assert.deepEqual(finalExamOrder.slice(5,19),[6,41,42,43,44,45,46,47,48,49,50,51,52,7]);
for(let n=1;n<=52;n++) {
  assert.equal(examAtRoute(String(n)),finalExamOrder[n-1]);
  assert.ok(!examTitle(n).includes("undefined"));
  if(n>6 && n<=40)for(const edition of ["4","5"])assert.equal(examAtRoute(String(n),edition),n);
  if(n>10&&n<=30)assert.equal(examAtRoute(String(n),"original"),n);
}
assert.equal(examAtRoute("53"),null);
assert.equal(examAtRoute("41","5"),null);
// The same problem can occur under different source IDs with minor edits.
// Flag repeated numeric choice sets and repeated groups of diagrams for review.
const signatures=new Map();
function checkUnique(key,id) {
  assert.ok(!signatures.has(key), "Check possible duplicate: "+signatures.get(key)+" / "+id);
  signatures.set(key,id);
}
const papers=[];
for(let k=1;k<=12;k++) {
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
      const mock=applyBankResultDescriptor(q,{answerText:"示例一"},{closed:{
        prompt:"测试选项排版", options:["示例一","示例二","示例三","示例四"],answerSpans:[{start:0,end:3}],
      }});
      Object.assign(q,mock.question);
    }
    q.resultInputIds=q.inputs.slice(0,i<25?1:undefined).filter(f=>!/^(计算过程|用比例知识解答的过程)$/.test(f.label)).map(f=>f.id);
    const question=sourceQuestion(q,i);
    const rules=q.resultInputIds.map((id,j)=>({id,expected:[q.inputs[j].choices?.[0]??"1"]}));
    const teaching={detailedSolution:{steps:[{title:"测试",content:"测试"}],answerSummary:"测试",pitfalls:[]}};
    const key=sourceKey(q,question,{rules},teaching);
    appendFollowup(id,question,key);
    keys.push(key);
    questions.push(question);
  }
  for (let n=1;n<=7;n++)assert.ok(chapters.has(n));
  const text=stems.join(" ")+questions.map(q=>q.stem).join(" ");
  assert.equal(questions.filter(q=>q.stem.includes("黄金比追问")).length, k>4 ? 1 : 0);
  const reciprocal=native.get(blueprint[25][k]);
  assert.ok(/倒数|互为|乘积为1/.test(JSON.stringify(reciprocal.native.blocks)) || ["SYNC-CH00-P011-0006","SYNC-CH00-P011-0007","SYNC-CH00-P011-0008"].includes(reciprocal.id),reciprocal.id);
  for (const re of [/二进制/,/黄金比|黄金分割|黄金长方形/,/收费|阶梯|超出|超过/,/跑道|运动场|跑步锻炼|操场|龙舟|圆形花坛|滑雪|跳绳|短跑|足球赛/,/数对/,/偏/,/比例尺/,/放大/,/保留|精确/,/圆环|鹅卵石|环形|半径|直径/,/周长/,/面积/,/解方程|解比例/])assert.ok(re.test(text),k+" "+re);
  assert.ok(k<=4 ? difficulty[0]===9 : [10,11].includes(difficulty[0]));
  assert.ok([28,29].includes(difficulty[2]+difficulty[3]));
  const paper={questions,keys};
  verifySourcePaper(paper);
  const blanks=questions.slice(25).flatMap(q=>q.fields).length;
  assert.ok([36,37,38].includes(blanks));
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
