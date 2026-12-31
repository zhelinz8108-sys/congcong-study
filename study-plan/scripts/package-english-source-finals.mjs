// Seal a private, reviewed edition. The public directory has no prompts, keys or source paths.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { appRoot, loadHolidayTestModule } from "./holiday-math-test-utils.mjs";

const [bookPath, recipient, qaRecipient, qaFolder] = process.argv.slice(2);
if (!bookPath || !recipient || !!qaRecipient !== !!qaFolder) throw Error("Expected BOOK PUBLIC_KEY [TEST_PUBLIC_KEY TEST_FOLDER]");
const { encryptEnglishSixKnowledge } = await loadHolidayTestModule("src/server/english-six-knowledge-envelope.ts");
const book = JSON.parse(await readFile(bookPath, "utf8"));
const sha256 = createHash("sha256").update(JSON.stringify(book)).digest("hex");
const ids = new Set(), prompts = new Set(), passages = new Set();
assert.equal(book.papers.length, 15);
const papers = book.papers.map(({number, title, focus, sections}, i) => {
  assert.equal(number, 41+i);
  assert.deepEqual(sections.map(s=>s.items.length), [10,5,5,5,5,5,5]);
  const items = sections.flatMap(s => s.items);
  assert.equal(items.reduce((n,q)=>n+q.points,0), 100);
  for (let unit=1;unit<=8;unit++) assert.equal(items.filter(q=>q.unit===unit).length,5);
  for (const s of sections) if (s.passage) {
    assert(!passages.has(s.passage)); passages.add(s.passage);
  }
  for (const [j,q] of items.entries()) {
    assert.equal(q.id, j+1);
    assert.match(q.sourceId,/^[0-9a-f]{12}$/);
    assert.match(q.qid,/^(?:sx-[a-f0-9]{12}-[a-f0-9]{12}|u[1-8]-q\d+)$/);
    assert(q.why.trim() && q.stem && q.page>0 && q.answer && q.sourceTitle);
    assert(!ids.has(q.qid)); ids.add(q.qid);
    const s=sections.find(s=>s.items.includes(q));
    const key=[s.passage, q.stem].join("").toLowerCase().replace(/[^a-z0-9一-龥]/g,"");
    assert(!prompts.has(key), "Repeated prompt " + number+"/"+q.id); prompts.add(key);
    if(q.options.length) {
      assert(q.options.includes(q.answer) && !q.variants.length);
      assert.equal(new Set(q.options).size,q.options.length);
    } else {
      for(const variant of [q.answer,...q.variants])
        assert.equal(variant.split(" | ").length, q.stem.split("___").length-1);
    }
  }
  return {number, title, focus};
});
const save = async (file,obj) => writeFile(file,JSON.stringify(obj)+"\n");
const seal = async (folder,pem) => save(path.join(folder,"source.encrypted.json"),
  encryptEnglishSixKnowledge(book, await readFile(pem,"utf8")));
if(qaRecipient) await seal(qaFolder,qaRecipient);
await seal(path.join(appRoot,"content/english-finals"),recipient);
await save(path.join(appRoot,"src/data/english-source-finals.json"),{sha256,papers});
console.log("Checked",ids.size,"unique source items,",passages.size,"distinct contexts");
