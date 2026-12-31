import assert from "node:assert/strict";
import {loadHolidayTestModule as load} from "./holiday-math-test-utils.mjs";
const {examGroupsFor}=await load("src/lib/math-final-exams.ts");
const {cleanExamValues,gradeExam}=await load("src/server/math-final-grading.ts");
export function verifyChoicePaper(original,paper,number) {
  const {questions,keys}=paper;
  assert.deepEqual(questions.map(q=>q.sourceNumber).sort((a,b)=>a-b),Array.from({length:50},(_,i)=>i+1));
  assert.deepEqual(examGroupsFor(questions)[0],[0,25]);
  const wholeChoices = questions.filter(q=>!q.grid && q.fields.length && q.fields.every(f=>f.options?.length));
  assert.deepEqual(wholeChoices.map(q=>q.sourceNumber),questions.slice(0,25).map(q=>q.sourceNumber));
  const values={};
  for (const [i,q] of questions.entries()) {
    const source = original.questions[q.sourceNumber-1];
    assert.equal(q.stem,source.stem);
    assert.equal(q.figure,source.figure);
    assert.deepEqual(q.grid,source.grid);
    assert.equal(keys[i].explanation,original.keys[q.sourceNumber-1].explanation);
    if (i<25) {
      const preserved = source.fields.every(f=>f.options?.length);
      if (preserved) assert.equal(q.fields.length,source.fields.length);
      else assert.equal(q.fields.length,1);
      for (const [j,f] of q.fields.entries()) {
        assert.ok(f.kind==="choice" || f.kind==="multi");
        if (preserved) assert.deepEqual(f.options,source.fields[j].options);
        else assert.equal(f.options.length,4);
        assert.equal(new Set(f.options.map(x=>x.html)).size,f.options.length);
        for(const pick of keys[i].values[j].split(",")) assert.equal(f.options.filter(o=>o.value===pick).length,1);
      }
    }
    q.fields.forEach((f,j)=>{ assert.ok(!(f.id in values)); values[f.id]=keys[i].values[j]; });
  }
  assert.throws(()=>cleanExamValues(questions,{},true));
  assert.throws(()=>cleanExamValues(questions,{...values,[questions[12].fields[0].id]:"invalid-choice"},false));
  const answers=cleanExamValues(questions,values,true);
  assert.equal(gradeExam(paper,answers).score,100,"Full credit "+number);
  for (let i=0;i<25;i++) {
    const f=questions[i].fields[0];
    for(const option of f.options.filter(o=>o.value!==answers[f.id])) {
      const marked=gradeExam(paper,{...answers,[f.id]:option.value});
      assert.equal(marked.score,98);
      assert.equal(marked.correct[i],false);
    }
  }
}
