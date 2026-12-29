import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { loadHolidayTestModule as load } from "./holiday-math-test-utils.mjs";

const {directory, catalogue, knowledge, springPaper, gradeSpring} = await load("src/server/english-six-b/course.ts");
const {speechForRuns} = await load("src/lib/english-six-knowledge-speech.ts");
const titles = ["The lion and the mouse","Good habits","A healthy diet","Road safety","A party","An interesting country","Summer holiday plans","Our dreams","Being a good student","A travel book"];
assert.deepEqual(directory.map(d => d.title), titles);
assert.deepEqual(directory.map(d => d.page), [6,16,26,36,48,58,68,78,46,88]);
for (const row of directory) {
  const n = row.number;
  const unit = knowledge(n);
  assert.ok(unit.sections.length >= (n <= 8 ? 9 : 5));
  assert.equal(unit.sections[0].blocks[0].rows.length, row.words);
  assert.equal(unit.sections[1].blocks[0].rows.length, row.phrases);
  for (const [word] of unit.sections[0].blocks[0].rows) {
    if (word[1]?.ipa) assert.deepEqual(speechForRuns(word),[word[0].text]);
  }
  if(n <= 8) {
    assert.ok(existsSync("public/english-knowledge/" + (n === 1 ? "lion" : "spring-"+n) + ".webp"));
    assert.equal(springPaper(n,"picture").questions.length,5);
    assert.equal(springPaper(n,"listen").questions.length,10);
    assert.ok(catalogue.filter(p=>p.unit===n).reduce((a,p)=>a+p.ids.length,0)>=130);
  }
}
const seen = new Set(), ids = new Set(), contexts = new Map();
const counts = {choice:0,fill:0,writing:0};
for (const {unit,slug,ids:keys} of catalogue) {
  const {questions} = springPaper(unit,slug);
  assert.deepEqual(keys,questions.map(q=>q.id));
  if(unit===11) assert.equal(questions.length,60);
  for (const q of questions) {
    const {id, options, context, prompt} = q;
    const key = JSON.stringify([context,prompt]);
    assert.ok(prompt.trim() && !seen.has(key) && !ids.has(id),id);
    ids.add(id);
    seen.add(key);
    counts[q.kind]++;
    if(q.topic.startsWith("听力")) {
      assert.ok(context.length>=100);
      contexts.set(context,(contexts.get(context) ?? 0)+1);
    }
    for(const attr of ["answer","explanation","expected","correct"]) assert.ok(!Object.hasOwn(q,attr));
    assert.throws(()=>gradeSpring(id,"   "));
    if(options.length) {
      assert.throws(()=>gradeSpring(id,"Z"));
      assert.equal(new Set(options.map(o=>o.text.trim())).size, options.length);
      const results=options.map(o=>gradeSpring(id,o.id));
      assert.equal(results.filter(r=>r.correct).length,1);
      assert.ok(results.every(r=>r.explanation.trim()));
    } else {
      const result=gradeSpring(id,"incorrect test response");
      assert.ok(result.answer.trim() && result.explanation.trim());
      assert.equal(result.correct,q.kind==="writing"?null:false);
      if(q.kind==="fill") {
        for(const value of result.answer.split(" / ")) assert.equal(gradeSpring(id," "+value.toUpperCase()+" ").correct,true,id);
      }
    }
  }
}
assert.equal(contexts.size,24);
assert.ok([...contexts.values()].every(n=>n===5));
assert.equal(catalogue.filter(p=>p.unit===11).length,4);
assert.ok(ids.size>=1600);
assert.throws(()=>gradeSpring("u1-q1","A"));
assert.equal(springPaper(1,"final-a"),undefined);
console.log({lessons:directory.length,sets:catalogue.length,total:ids.size,counts});
