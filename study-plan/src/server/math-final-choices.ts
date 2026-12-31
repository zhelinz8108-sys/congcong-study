import "server-only";
import { finalExamGroups, type ExamField, type ExamQuestion } from "@/lib/math-final-exams";
import type { ExamPaper, PaperKey } from "./math-final-grading";

const letters = "ABCD";
const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const gcd = (a: number, b: number): number => b ? gcd(b, a % b) : Math.abs(a);
function fraction(a: number, b: number, ratio = false) {
  const d = gcd(a, b);
  return ratio ? [a / d, b / d].join("∶") : b === d ? String(a / d) : [a / d, b / d].join("/");
}
function typeset(s: string) {
  return escape(s).replace(/(-?\d+π?)\/(\d+)/g, "<math><mfrac><mrow><mtext>$1</mtext></mrow><mn>$2</mn></mfrac></math>");
}

// Read only ordinary numerical responses. Questions with free constructions,
// alternative valid solutions or a selectable subfield keep their original form.
function alternatives(field: ExamField, raw: string, stem: string) {
  const v = raw.normalize("NFKC").replace(/[−－]/g, "-").replace(/\s/g, "");
  if (field.options || !["number","ratio","simplestRatio","simplestFraction","pi"].includes(field.kind)) return;
  const ratio = /^(\d+)[:∶](\d+)$/.exec(v);
  const ratioField = field.kind === "ratio" || field.kind === "simplestRatio";
  const f = /^(-?\d+)(π?)\/(\d+)$/.exec(v);
  const pi = /^(-?\d*(?:\.\d+)?)π$/.exec(v);
  let choices: string[];
  if ((ratioField && ratio) || (!ratioField && f)) {
    const a = Number((ratioField ? ratio! : f!)[1]), b = Number(ratioField ? ratio![2] : f![3]);
    if (a <= 0 || b <= 0) return;
    const suffix = f?.[2] ?? "";
    const fmt = (x: number, y: number) => {
      const reduced = fraction(x, y, ratioField);
      return suffix ? reduced.replace(/^(\d+)/, "$1π") : reduced;
    };
    choices = [[a,b],[b,a],[a,a+b],[b,a+b],[a+b,b],[a,b+1],[a+1,b],[a+2,b],[a,b+2]].map(([x,y])=>fmt(x,y));
  } else {
    if (ratioField || (!pi && !/^-?\d+(?:\.\d+)?$/.test(v))) return;
    const token = pi ? pi[1] || "1" : v, n = Number(token);
    if (!Number.isFinite(n) || Math.abs(n)>1e9) return;
    const precision = token.split(".")[1]?.length ?? 0;
    const rounded = (x:number) => Number(x.toFixed(Math.min(8, precision + 2)));
    const step = precision ? 10 ** -precision : Math.max(1,10 ** (Math.floor(Math.log10(Math.max(1,Math.abs(n))))-1));
    const unit = field.unit ?? "";
    const rate = /[%％]/.test(unit) && n >= 0 && n <= 100;
    const count = !precision && /^(?:人|位|个|份|本|件|支|辆|条|组|次|种|盒|棵|盏|袋|张|套|颗)$/.test(unit);
    const contextual = rate ? [100-n, n*2, n/2] : /半径|直径|圆周|面积|体积|圆柱|圆锥/.test(stem) ? [n/2,n*2,n/3,n*3] : /比|倍|平均|分数|百分/.test(stem) ? [n/2,n*2,n*1.5] : [];
    const numbers = [n,...contextual,n+step,n-step,n+2*step,n-2*step,n+3*step,n-3*step,n+4*step,n-4*step];
    choices = numbers.map(rounded).filter(x=>(n<0 || x>=0) && (!rate || x<=100) && (!count || Number.isInteger(x)))
      .map(x=>String(x)+(pi ? "π" : ""));
  }
  const distinct = [...new Set(choices)];
  if (distinct.length < 4) return;
  return distinct.slice(0,4).map(s=>typeset(s)+escape(field.unit ?? ""));
}

function revisedQuestion(q: ExamQuestion, key: PaperKey, position: number, seat: number) {
  if (q.grid || key.rule || !q.fields.length || q.fields.length > 4) return;
  const byField = q.fields.map((field,i)=>alternatives(field,key.values[i],q.stem));
  if (!byField.every((a): a is string[] => !!a)) return;
  const display = (r: number) => byField.map((opts,i) => {
    // For paired quantities include the two single-error cases as well as both errors.
    const index = byField.length === 1 ? r : r === 0 ? 0 : r === 3 ? 2 : (i+r)%2 ? 1 : 0;
    return opts[index];
  }).join("，");
  const rows = [0,1,2,3].map(display);
  if (new Set(rows).size !== 4) return;
  const wrong = rows.slice(1);
  if (position%2) wrong.reverse();
  wrong.splice(seat,0,rows[0]);
  const options = wrong.map((html,i)=>({value:letters[i],html}));
  const labels = q.fields.map(f=>f.label.replace(/<[^>]+>/g,"").trim());
  const hint = labels.length > 1 ? "按「"+labels.join("、")+"」的顺序选一组答案。" :
    labels[0] && !/^(答案|结果|填空|数值|填写答案)$/.test(labels[0]) ? "请选择「"+labels[0]+"」的值。" : "";
  const field: ExamField = {id:"choice."+position,kind:"choice",label:"选择答案",options};
  return {
    question:{...q, fields:[field], ...(hint ? {choiceHint:hint} : {})},
    key:{...key, values:[letters[seat]], answer:letters[seat]+"．"+rows[0]},
  };
}

// New editions reorder only for presentation. All 50 stems, figure associations,
// original explanations and the 12 original choices come from the published paper.
export function halfChoicePaper(paper: ExamPaper, number: number): ExamPaper {
  if (paper.questions.length !== 50 || paper.keys.length !== 50) throw new Error("Expected a whole final paper");
  const selected = new Map<number, {question:ExamQuestion;key:PaperKey}>();
  // Some investigations already require only selecting answers. Count each whole
  // exercise once; a choice paired with a written response remains an investigation.
  paper.questions.forEach((q,idx)=>{
    if (idx>=12 && !q.grid && q.fields.length && q.fields.every(f=>f.options?.length)) {
      selected.set(idx,{question:q,key:paper.keys[idx]});
    }
  });
  const quotas = [7,3,3];
  const pools = [1,2,3].map((group)=>{
    const [start,end] = finalExamGroups[group];
    const indices = Array.from({length:end-start},(_,i)=>start+i);
    const offset = number * (group+2) % indices.length;
    return [...indices.slice(offset),...indices.slice(0,offset)];
  });
  function take(indices: number[], limit: number) {
    let added = 0;
    for (const idx of indices) {
      if (added === limit || selected.size===13) break;
      if (selected.has(idx)) continue;
      const seat = (number + selected.size * 3 + Math.floor(selected.size/4)*2) % 4;
      const row = revisedQuestion(paper.questions[idx],paper.keys[idx],idx+1,seat);
      if (row) { selected.set(idx,row); added++; }
    }
  }
  pools.forEach((indices,i)=>take(indices,Math.max(0,quotas[i]-indices.filter(idx=>selected.has(idx)).length)));
  for (const indices of pools) take(indices,13-selected.size);
  if (selected.size !== 13) throw new Error("Insufficient suitable choice questions in final paper "+number);
  const sections = finalExamGroups.map(([a,b],section)=>Array.from({length:b-a},(_,i)=>({idx:a+i,section})));
  const rows = sections.flat().map(({idx,section})=>{
    const converted = selected.get(idx);
    return {idx, section:converted ? 0 : section, q:converted?.question ?? paper.questions[idx], key:converted?.key ?? paper.keys[idx]};
  }).sort((a,b)=>a.section-b.section || a.idx-b.idx);
  return {
    questions:rows.map(({q,idx,section},i)=>({...q,sourceNumber:idx+1,section,fields:q.fields.map((f,j)=>({...f,id:(i+1)+"."+(j+1)}))})),
    keys:rows.map(r=>r.key),
  };
}
