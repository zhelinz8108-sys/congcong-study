import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

export async function checkChineseTerm(base, home, headers) {
  const index = JSON.parse(await readFile("src/data/chinese-six-index.json", "utf8"));
  const ids = index.items.map(i => i.id).concat(index.skills.map(s => "skill-" + String(s.number).padStart(2, "0")));
  const route = home + "/term-review";
  const get = async (path, requestHeaders) => {
    const response = await fetch(base + path, { headers: requestHeaders, signal: AbortSignal.timeout(20000) });
    assert.equal(response.status, 200, path);
    return response.text();
  };
  for (const path of [home, "/chinese"]) {
    assert.match(await get(path, headers), /data-chinese-path="v1"/);
    assert.doesNotMatch(await get(path, {}), /data-chinese-path|五年语文课/);
  }
  const page = await get(route, headers);
  assert.match(page, /data-chinese-term/);
  assert.equal((page.match(/data-term-material="/g) ?? []).length, ids.length);
  for (const id of ids) assert.ok(page.includes('href="' + home + '/six/study/' + id + '"'), id);
  assert.ok((await get(home + "/six", headers)).includes('href="' + route + '"'));
  assert.match(await get("/chinese/term-review", headers), /data-chinese-term/);
  for (const path of [route, "/chinese/term-review"]) {
    for (const anonymous of [{}, { RSC: "1" }]) {
      assert.doesNotMatch(await get(path, anonymous), /data-chinese-term|data-term-material|six\/study\/lesson-01/);
    }
  }
  for (const file of ["cover", "first", "second"]) {
    const response = await fetch(base + "/chinese-term/" + file + ".webp", { signal: AbortSignal.timeout(10000) });
    assert.equal(response.status, 200);
    assert.equal(Buffer.from(await response.arrayBuffer()).toString("ascii", 8, 12), "WEBP");
  }
  console.log("Chinese term review verified: 191 links, short URL, 3 illustration files and private access.");
}
