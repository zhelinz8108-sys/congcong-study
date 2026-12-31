import {readFileSync, statfsSync} from "node:fs";
import {gzipSync} from "node:zlib";
import {loadHolidayTestModule} from "./scripts/holiday-math-test-utils.mjs";
const {englishSixKnowledgePublicKey} = await loadHolidayTestModule("src/server/english-six-knowledge-envelope.ts");
const recipient = englishSixKnowledgePublicKey(process.env.HOLIDAY_MATH_700_KEY.trim());
const get=file=>JSON.parse(readFileSync("content/english-six/"+file+".json","utf8"));
const sources=get("index").resources.filter(r=>r.edition==="new");
const papers=get("bank/index").papers.filter(p=>p.edition==="new" && sources.some(r=>r.id===p.sourceId)).map(p=>{
 if(!/^[0-9a-f]{12}-[0-9a-f]{8}$/.test(p.id))throw Error("format");
 const {questions}=get("bank/papers/"+p.id);
 return {...p,questions:questions.filter(q=>q.kind!=="writing")};
});
const assessments=Array.from({length:8},(_,i)=>get("practice/"+(i+1)+"" ));
const summary=sources.map(({id,title,units,stage,pageCount})=>({id,title,units,stage,pageCount}));
const space=["/www/study-plan","/www/study-plan-data"].map(p=>{const s=statfsSync(p);return s.bavail*s.bsize/1048576});
console.log(papers.length,space.join(" "));
process.stdout.write(gzipSync(JSON.stringify({recipient,papers,assessments,summary})));
