// Compile the selected native bank edition inside the isolated print worker.
// The checked-in lesson plan has stable source IDs only. All keys stay sealed.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import katex from "katex";
import { loadHolidayTestModule as load } from "./holiday-math-test-utils.mjs";

const readPlan=async name=>JSON.parse(await readFile(new URL(name,import.meta.url),"utf8"));
const original=await readPlan("./math-source-finals.json");
const extension=await readPlan("./math-source-extension.json");
assert.equal(extension.length,50);
export const blueprint=original.map((row,i)=>{
  assert.equal(row.length,5); assert.equal(extension[i].length,9);
  return [...row,...extension[i].slice(1)];
});
const { gradeBankFinalAnswers } = await load("src/lib/grade6-bank-grader.ts");
const { cleanExamValues, gradeExam, ExamInputError } = await load("src/server/math-final-grading.ts");
const { formatChoiceFractions } = await load("src/lib/math-final-exams.ts");
const { assertBankNative } = await load("src/lib/grade6-bank-native-validation.ts");

const escape = s=>String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const prose = s=>formatChoiceFractions(escape(s)).replace(/\r?\n/g,"<br>");
const math = tex=>katex.renderToString(tex,{output:"mathml",trust:false,strict:"ignore",throwOnError:true})
  .replace(/<annotation\b[^>]*>[\s\S]*?<\/annotation>/g,"");

function diagram(block) {
  const shapes=block.shapes.map(({type,value,...props})=>{
    const attrs=Object.entries({fill:type==="text"?"currentColor":"none",...props}).map(([key,v])=>{
      const name=key.replace(/[A-Z]/g,upper=>"-"+upper.toLowerCase());
      return name+'="'+escape(v)+'"';
    }).join(" ");
    return "<"+type+" "+attrs+">"+(type==="text"?escape(value):"")+"</"+type+">";
  });
  return '<span class="bank-chart"><svg xmlns="http://www.w3.org/2000/svg" width="'+block.viewBox[2]+'" viewBox="'+block.viewBox.join(" ")+'" role="img" aria-label="'+escape(block.label)+'">'+shapes.join("")+'</svg></span>';
}
function sourceLabel(q) {
  const book=q.id.startsWith("SYNC-")?"同步讲义":q.id.startsWith("G6E-")?"培优讲义":q.sourceName
    .replace(/\.pdf$/i,"").replace(/^(26秋|26新)?(六上|六年级（上）|六年级上册)?(苏教版)?数学\s*/,"").replace(/《苏教版》|【苏教版】/g,"").trim();
  return book+" · 第 "+q.sourcePage+" 页"+(q.resultAssessment==="closed-v1"?" · 改为选择作答":"");
}

export function sourceQuestion(q,index) {
  assertBankNative(q.inputs,q.native);
  const inputs=q.resultInputIds.map(id=>q.inputs.find(field=>field.id===id));
  const choice=index<25;
  assert.ok(inputs.length && inputs.every(f=>choice?f.kind==="choice":f.kind==="text"),q.id);
  if (choice) assert.equal(inputs.length,1);
  const fieldName = i=>(index+1)+"."+(i+1);
  const sequence = i=>"①②③④⑤⑥⑦⑧⑨⑩"[i];
  function slot(id) {
    if (choice) return "　";
    const i=q.resultInputIds.indexOf(id);
    assert.ok(i>=0,q.id);
    return '<span class="bank-slot">'+(inputs.length>1?sequence(i):"　")+'</span>';
  }
  function inline(nodes) {
    return nodes.map(node=>{
      if (node.type==="math") return math(node.tex);
      if (node.type==="text") return prose(node.value);
      if (node.type==="fraction") return '<span class="exam-frac"><span>'+inline(node.numerator)+'</span><span>'+inline(node.denominator)+'</span></span>';
      return slot(node.fieldId);
    }).join("");
  }
  const blocks=q.native.blocks;
  const removed=new Set();
  const fields=inputs.map((f,i)=>{
    const id=fieldName(i);
    if (choice) {
      // Move only a complete run of labelled options into the actual tap targets.
      // Diagrams with embedded letters stay in their original position.
      const rows=blocks.map((b,j)=>b.type==="paragraph"?[j,inline(b.content).trim()]:null).filter(Boolean);
      const matches=f.choices.map(letter=>/^[A-E]$/.test(letter)?rows.find(([,s])=>new RegExp("^"+letter+"[．.、]").test(s)):null);
      const separated=matches.every((m,k)=>m && (k===0||m[0]===matches[0][0]+k) && m[1].length>2);
      const options=f.choices.map((value,k)=>{
        if (separated) removed.add(matches[k][0]);
        return {value,html:separated?matches[k][1].slice(2).trim():escape(value)};
      });
      return {id,label:separated?"选择答案":"请选择一项",kind:"choice",options};
    }
    const hint=f.label.replace(/(?:的)?(?:列式|竖式|计算)?[过算]程(与|及)?(结果|答案|最终结果)?/g,"").replace(/、?最终结果/g,"").trim();
    const label=inputs.length===1 ? "答案" : sequence(i)+" "+(!hint || /^(第\s*\d+\s*空|答案|结果)$/.test(hint)?"答案":hint);
    return {id,label,kind:"number"};
  });
  const stem=blocks.map((b,i)=>{
    if(removed.has(i))return "";
    if(b.type==="diagram")return diagram(b);
    if(b.type==="table")return '<span class="bank-chart"><table><tbody>'+b.rows.map(row=>"<tr>"+row.map(cell=>"<td>"+inline(cell)+"</td>").join("")+"</tr>").join("")+"</tbody></table></span>";
    // The bank also stores optional scratch work. The exam already supplies
    // its own scratchpad, so only render required answer slots here.
    if(b.type==="response")return choice||!q.resultInputIds.includes(b.fieldId)?"":slot(b.fieldId);
    if(b.type==="heading")return '<strong>'+escape(b.text)+'</strong>';
    assert.equal(b.type,"paragraph");
    const text=inline(b.content).trim();
    return !text||choice&&/^选择[：:]$/.test(text)?"":'<span class="bank-row">'+text+'</span>';
  }).join("");
  assert.ok(stem && !/<(?:script|iframe|foreignObject|image|object|embed|a)\b|\bon\w+\s*=|javascript:|undefined|NaN/i.test(stem),q.id);
  return {stem,fields,sourcePage:sourceLabel(q),section:[25,31,34,37,40,50].findIndex(end=>index<end)};
}

export function sourceKey(q,question,plan,teaching) {
  const byId=new Map(q.resultInputIds.map((id,i)=>[id,question.fields[i].id]));
  const remap=id=>{assert.ok(byId.has(id),q.id);return byId.get(id)};
  const rules=q.resultInputIds.map(id=>{
    const rule=plan.rules.find(r=>r.id===id);
    assert.ok(rule?.expected.length,q.id);
    return {...rule,id:remap(id)};
  });
  const fractionGroups=(plan.fractionGroups??[]).map(g=>({numeratorId:remap(g.numeratorId),denominatorId:remap(g.denominatorId)}));
  const values=rules.map(rule=>rule.resultParts?rule.resultParts.map(p=>p.expected).join("；"):rule.expected[0]);
  if (question.fields[0].options) {
    const {id,options}=question.fields[0];
    // Some choices are measurements (e.g. "3厘米") with a numeric key and
    // unit. The canonical response must be the actual selectable value.
    const valid=options.filter(o=>gradeBankFinalAnswers(null,{[id]:o.value},rules).outcome==="correct");
    assert.equal(valid.length,1,"Unselectable or ambiguous choice "+q.id);
    values[0]=valid[0].value;
  }
  const t=teaching.detailedSolution;
  assert.ok(t?.steps.length && t.answerSummary,q.id);
  const answer=question.fields[0].options ? "选项 "+prose(values[0]) : prose(t.answerSummary);
  const explanation=[t.thought,...t.steps.map(s=>s.title+"　"+s.content),...t.pitfalls.map(p=>"易错点　"+p)]
    .filter(Boolean).map(prose).join("<br>");
  return {values,answer,explanation,bank:{rules,fractionGroups}};
}

// The bank has four distinct golden-ratio items. Keep each further source
// intact and score the explicitly marked follow-up within that same question.
const goldenFollowups = new Map([
  ["SYNC-CH04-P165-0156", ["米",
    "保持菜地的宽不变，向长的一端扩建成黄金长方形。按长是宽的 1.618 倍计算，长还要增加多少米？",
    "周长的一半是 12 米，按 7∶5 分成 7 米和 5 米。目标长为 5 × 1.618 米，减去原长 7 米。",
    5 * 1.618 - 7]],
  ["SYNC-CH06-P203-0026", ["厘米",
    "把图纸上的零件外框改成黄金长方形，长不变，宽取长的 0.618 倍。图上的宽要减小多少厘米？",
    "图纸按同一比例放大，原图宽为 10 × 3.2 ÷ 5 厘米。用原图宽减去新宽 10 × 0.618 厘米。",
    10 * 3.2 / 5 - 10 * .618]],
  ["SYNC-CH05-P191-0111", ["厘米",
    "将这根铁丝拉直，在黄金分割点剪开。较长的一段按全长的 0.618 计算，长多少厘米？保留两位小数。",
    "铁丝全长等于原长方形的周长。先算（8 ＋ 4.56）× 2，再乘 0.618，最后保留两位小数。",
    Number(((8 + 4.56) * 2 * .618).toFixed(2))]],
  ["SYNC-CH04-P165-0157", ["厘米",
    "在框架里加一根平行于宽的分隔条，按黄金比分割长边。左侧占长边的 0.618，分隔条离左边多少厘米？",
    "长与宽的和是 250 ÷ 2 厘米，长占其中的五分之三。用长边的长度乘 0.618。",
    250 / 2 * 3 / 5 * .618]],
  ["G6E-CH05-Q066", ["厘米",
    "在方框内居中画一个等长的黄金长方形，宽为长的 0.618 倍。沿宽的方向两侧留白相等，每侧留白多少厘米？",
    "新宽为 12 × 0.618 厘米。原宽 8 厘米减去新宽是两侧留白的合计，还要除以 2。",
    (8 - 12 * .618) / 2]],
  ["G6-T13-Q001", ["平方厘米",
    "保留缩小后的长，把宽改为这条长边的 0.618 倍。得到的黄金长方形面积是多少平方厘米？",
    "先求缩小后的长 8 ÷ 2 ＝ 4 厘米。再求新宽 4 × 0.618 厘米，最后用长乘宽。",
    4 * 4 * .618]],
  ["G6-T10-Q009", ["平方厘米",
    "另取一张同样大的纸，宽不变，裁成黄金长方形，长按宽的 1.618 倍取值。裁去的纸有多少平方厘米？",
    "新长为 8 × 1.618 厘米。裁去的长条长 8 厘米，宽是 14 厘米与新长的差，二者相乘。",
    (14 - 8 * 1.618) * 8]],
  ["SYNC-CH04-P165-0158", ["厘米",
    "保持原来的长不变，另做一个黄金长方形框架，宽为长的 0.618 倍。新框架一共要用多少厘米铁丝？",
    "长与宽之和为 96 ÷ 2 厘米，其中长占八分之五。先求长，再求新宽，将长与新宽相加后乘 2。",
    96 * 5 / 8 * (1 + .618)]],
]);

export function appendFollowup(sourceId,question,key) {
  const extra=goldenFollowups.get(sourceId);
  if (!extra) return;
  const [unit,prompt,why,computed]=extra;
  assert.equal(question.fields.length,1);
  const first=question.fields[0];
  assert.equal(first.id,"33.1");
  assert.equal(first.kind,"number");
  const id="33.2", value=String(Number(computed.toFixed(6)));
  first.label="原题答案";
  question.stem+='<span class="bank-row"><strong>黄金比追问（补充）</strong>　'+prose(prompt)+'</span>';
  question.fields.push({id,kind:"number",label:"追问答案",unit});
  key.bank.rules.push({id,expected:[value],numeric:true,unit});
  key.values.push(value);
  key.answer+="<br>追问　"+value+" "+unit;
  key.explanation+="<br><strong>黄金比追问</strong>　"+why+"结果为 "+value+" "+unit+"。";
}

export function verifySourcePaper(paper) {
  const {questions,keys}=paper;
  assert.equal(questions.length,50);
  assert.equal(keys.length,50);
  assert.equal(questions.filter(q=>q.fields[0].options).length,25);
  assert.doesNotMatch(JSON.stringify(questions),/"(?:rules|expected|keys|bank|answerText|explanation|answerSummary)"\s*:/);
  const perfect={};
  questions.forEach((q,n)=>q.fields.forEach((f,j)=>{perfect[f.id]=keys[n].values[j]}));
  assert.equal(gradeExam(paper,cleanExamValues(questions,perfect,true)).score,100);
  questions.forEach(q=>q.fields.forEach((f,j)=>{
    const bad=f.options?f.options.find(o=>o.value!==perfect[f.id]).value:"__wrong__";
    assert.equal(gradeExam(paper,cleanExamValues(questions,{...perfect,[f.id]:bad},true)).score,98,f.id+" / "+j);
    assert.throws(()=>cleanExamValues(questions,{...perfect,[f.id]:""},true),ExamInputError);
  }));
}

export async function compileSourceFinals() {
  const { getBankQuestion,getPrivateBankAnswer,getBankResultPlan }=await load("src/server/grade6-bank/bank.ts");
  const { getBankDetailedSolution }=await load("src/server/grade6-bank/detailed-solution.ts");
  const { bankResultTeaching }=await load("src/server/grade6-bank/result-teaching.ts");
  assert.equal(blueprint.length,50);
  assert.equal(new Set(blueprint.flatMap(row=>row.slice(1))).size,600);
  const papers=[];
  for(let k=1;k<=12;k++){
    const questions=[],keys=[];
    for(const row of blueprint) {
      const id=row[k],q=await getBankQuestion(id),plan=await getBankResultPlan(id);
      assert.ok(q?.native && plan?.ready,id);
      const question=sourceQuestion(q,questions.length);
      const teaching=await bankResultTeaching(id,await getBankDetailedSolution(id),(await getPrivateBankAnswer(id)).answerText);
      const key=sourceKey(q,question,plan,teaching);
      appendFollowup(id,question,key);
      keys.push(key);
      questions.push(question);
    }
    assert.equal(questions.filter(q=>q.stem.includes("黄金比追问")).length, k>4 ? 1 : 0);
    const paper={questions,keys};
    verifySourcePaper(paper);
    papers.push(paper);
  }
  return papers;
}
