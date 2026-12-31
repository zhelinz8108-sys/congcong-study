import {readFileSync} from "node:fs";
import {gzipSync} from "node:zlib";
const get=file=>JSON.parse(readFileSync("content/english-six/"+file+".json","utf8"));
const pages=Array.from({length:8},(_,i)=>{
 const {sourceId}=get("practice/"+(i+1));
 if(!/^[0-9a-f]{12}$/.test(sourceId))throw Error("Invalid source");
 return get("resources/"+sourceId).pages.map(p=>p.blocks.map(b=>b.text||"").join("\n"));
});
process.stdout.write(gzipSync(JSON.stringify(pages)));
