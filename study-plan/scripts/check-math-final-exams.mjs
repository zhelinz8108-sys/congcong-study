import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const digest = bytes => createHash("sha256").update(bytes).digest("hex");

export function verifyEditedStems(article, expected) {
  const stems = [...article.matchAll(/<div class="exam-stem">([\s\S]*?)<\/div>/g)].map(match => match[1]);
  assert.equal(stems.length, 50);
  assert.equal(digest(JSON.stringify(stems)), expected.stems, "Stale exam text on paper " + expected.number);
}

// Inspect the displayed stem and the area BEFORE the controls only. Neither
// marked answers nor the student's own drawing count as a supplied diagram.
export function auditExamFigures(article, paper) {
  const entries = [...article.matchAll(/<li id="q(\d+)"[^>]*>[\s\S]*?<div class="exam-stem">([\s\S]*?)<div class="exam-inputs">/g)];
  assert.equal(entries.length, 50, "Unverified questions on paper " + paper);
  const counts = { original: 0, grid: 0, compass: 0, route: 0, reference: 0, missing: 0, geometry: 0, pending: 0, added: 0, positionAdded: 0, geometryAdded: 0 };
  for (const [, id, question] of entries) {
    const stem = question.split("</div>")[0].replace(/<[^>]*>|&nbsp;|\s/g, "").normalize("NFKC");
    const position = /偏[东西南北]|方位|观测点|偏角|方向|[向往沿朝正][东西南北]|东南|东北|西南|西北|数对|坐标|格点|方格|确定位置|路线|路径|面向|比例尺|图上|距离|相距/.test(stem);
    const geometry = /圆(?!珠笔|梦|满)|半径|直径|底面|侧面|表面积|三角形|四边形|梯形|长方形|正方形|长方体|正方体|扇形|棱长|立方体|球体|图形.{0,10}(?:放大|缩小|周长|面积)|轴对称|旋转|跑道|车轮/.test(stem);
    const kind = /data-position-diagram="(grid|route|compass)"/.exec(question)?.[1];
    const pictured = /<(?:img|svg|canvas)\b/.test(question);
    const supplemental = Boolean(kind || question.includes("data-math-diagram="));
    if (supplemental) {
      assert.ok(pictured && !/NaN|Infinity/.test(question), "Invalid diagram " + paper + "/" + id);
      counts.added++;
      if (position || kind) counts.positionAdded++;
      if (geometry) counts.geometryAdded++;
    }
    if (kind) {
      counts[kind]++;
      if (/方向参考/.test(question)) counts.reference++;
    } else if (position) {
      if (!pictured) counts.missing++;
      else if (!supplemental) counts.original++;
    }
    if (geometry) {
      counts.geometry++;
      if (!pictured) counts.pending++;
    }
  }
  console.log("Exam diagrams paper=" + paper + " checked=50 " + Object.entries(counts).map(([key,n]) => key + "=" + n).join(" "));
  return counts;
}

// The cover can link to the same paper. Only trust the status on the
// numbered library row and never inspect the child's answers or progress.
function thirdPaperSubmitted(listing, path) {
  const rows = [...listing.matchAll(/<li\b[^>]*\sid="paper-3"[^>]*>([\s\S]*?)<\/li>/g)];
  assert.equal(rows.length, 1, "Expected one third-paper directory entry");
  const links = rows[0][1].match(/<a\b[^>]*>/g) ?? [];
  assert.equal(links.length, 1, "Expected one link in the third-paper row");
  assert.ok(links[0].includes(' class="exam-paper-link"') && links[0].includes(` href="${path}"`));
  const status = /\sdata-status="(待开始|作答中|已交卷)"/.exec(links[0]);
  assert.ok(status, "Missing or invalid third-paper directory status");
  return status[1] === "已交卷";
}

export async function verifyMathFinalExams(base, headers, { directoryOnlyPaper3 = false } = {}) {
  const directory = "/subjects/4ea6b4fe-bfd3-440f-b780-6d71c2011609/math/final-exams";
  const files = "/api/grade-six-reviews/math-final-";
  const get = (path, init = {}) => fetch(base + path, {
    headers, signal: AbortSignal.timeout(20000), redirect: directoryOnlyPaper3 ? "error" : "follow", ...init,
  });
  const home = await get(directory);
  assert.equal(home.status, 200);
  const listing = await home.text();
  assert.ok(listing.includes(`href="${files}student?download=1"`));
  assert.ok(listing.includes('class="exam-cover-go"') && listing.includes('aria-label="按作答状态筛选"'));
  const cover = await get("/math-final/geometry-desk.webp", { headers: { ...headers, Range: "bytes=0-11" } });
  assert.equal(cover.status, 206);
  assert.equal(cover.headers.get("content-type"), "image/webp");
  assert.equal(Buffer.from(await cover.arrayBuffer()).toString("ascii", 8, 12), "WEBP");
  const edition = JSON.parse(await readFile(new URL("../content/math-final-revision/edition.json", import.meta.url), "utf8"));
  const extension = JSON.parse(await readFile(new URL("../content/math-final-extension/edition.json", import.meta.url), "utf8"));
  const sprint = JSON.parse(await readFile(new URL("../content/math-final-sprint/edition.json", import.meta.url), "utf8"));
  const inquiry = JSON.parse(await readFile(new URL("../content/math-final-inquiry/edition.json", import.meta.url), "utf8"));
  const current = JSON.parse(await readFile(new URL("../src/data/math-final-choice-print.json", import.meta.url), "utf8"));
  assert.equal(current.papers.length,52);
  let finished = 0;
  const rows=[...listing.matchAll(/<li id="paper-(\d+)">([\s\S]*?)<\/li>/g)];
  assert.deepEqual(rows.map(m=>Number(m[1])),Array.from({length:52},(_,i)=>i+1));
  for (const [,position,markup] of rows) {
    assert.ok(markup.includes('href="'+directory+'/'+position+'"'));
    assert.equal(markup.includes("教辅原题"),Number(position)>=7 && Number(position)<=18);
  }
  for (let position=7;position<=18;position++) {
    const id=position+34;
    const page=await get(directory+"/"+position);
    assert.equal(page.status,200);
    const html=await page.text();
    const article=html.match(/<article class="exam-sheet"[^>]*>([\s\S]*?)<\/article>/)?.[1];
    assert.ok(article && article.includes("<svg") && article.includes("<mfrac>"));
    assert.equal((article.match(/class="exam-source"/g)??[]).length,50);
    assert.equal(article.includes("黄金比追问（补充）"),position>=11);
    assert.ok(article.includes('aria-label="放大示意图"'));
    const items=[...article.matchAll(/<li id="q(\d+)"[\s\S]*?<\/li>/g)];
    assert.equal(items.length,50);
    for (const [i,[item,no]] of items.entries()) {
      assert.equal(Number(no),i+1);
      assert.equal(item.includes('type="radio"'),i<25);
      assert.ok(item.includes('name="field-'+no+'.1"'));
    }
    const submitted=html.includes('aria-label="考试成绩"');
    if (submitted) finished++;
    assert.equal((article.match(/class="exam-feedback /g)??[]).length,submitted?50:0);
    assert.equal((await get(files+"answers-"+id,{method:"HEAD"})).status,submitted?200:403);
    const pdf=await get(files+"student-"+id,{headers:{...headers,Range:"bytes=0-4"}});
    assert.equal(pdf.status,206);
    assert.equal(await pdf.text(),"%PDF-");
  }
  const reviewed = [...edition.papers.slice(0, 4), ...inquiry.papers, ...extension.papers, ...sprint.papers];
  assert.equal(sprint.papers.length, 10);
  for (let number = 1; number <= 40; number++) {
    const path = directory + "/" + number;
    assert.ok(listing.includes(`href="${directory}/${number<7?number:number+12}"`), path);
    if (directoryOnlyPaper3 && number === 3) {
      if (thirdPaperSubmitted(listing, path)) finished++;
      continue;
    }
    const page = await get(path + (number>=7 ? "?edition=5" : "?view=answers"));
    assert.equal(page.status, 200, path);
    const html = await page.text();
    const article = html.match(/<article class="exam-sheet"[^>]*>([\s\S]*?)<\/article>/)?.[1];
    assert.ok(article, path);
    assert.deepEqual([...article.matchAll(/<li id="q(\d+)"/g)].map(m => Number(m[1])), Array.from({length:50},(_,i)=>i+1));
    assert.ok(article.includes("<mfrac>") && article.includes("<svg") && article.includes('class="draw-layer"'));
    const options = article.match(/type="radio"/g) ?? [];
    assert.ok(options.length >= (number < 6 ? 60 : 48) && article.includes('name="field-50.'));
    const focus = number>=7 ? article.slice(article.indexOf('<section id="part-3"'),article.indexOf('<section id="part-4"')) :
      article.slice(article.indexOf('<li id="q27"'),article.indexOf('<li id="q33"'));
    if(number>=7) {
      const choices=article.slice(article.indexOf('<section id="part-1"'),article.indexOf('<section id="part-2"'));
      assert.equal((choices.match(/<li id="q/g)??[]).length,25);
      const entries=[...choices.matchAll(/<li id="q\d+"[\s\S]*?<\/li>/g)];
      assert.equal(entries.filter(([q])=>q.includes('class="exam-field answers-choice"') && !q.includes('class="exam-field written"')).length,25);
    }
    if (number >= 6) {
      assert.match(focus, /综合探究/);
      assert.match(html, /<legend>综合探究<\/legend>/);
      assert.doesNotMatch(article, /判断并说明理由|<legend>判断<|<span>(正确|错误)<\/span>/);
      assert.ok(((number>=7 ? article : focus).match(/aria-label="放大示意图"/g) ?? []).length >= 3, path);
    } else assert.match(focus, /判断并说明理由/);
    const coverage = auditExamFigures(article, number);
    if (number >= 6) assert.equal(coverage.missing + coverage.pending, 0, path);
    if (number > 10) {
      assert.ok(coverage.added > 0, "Missing supplemental diagrams on " + path);
      const prompts = [...article.matchAll(/<li id="q(\d+)"[^>]*>([\s\S]*?)<div class="exam-inputs">/g)];
      for (const [, id, prompt] of prompts) {
        if (Number(id) >= 39 && Number(id) <= 43) {
          assert.match(prompt, /<svg\b/, "Missing reading or drawing diagram on " + path + "#" + id);
          assert.doesNotMatch(prompt, /data-math-diagram="exam"/);
        } else if (prompt.includes("<svg")) {
          assert.match(prompt, /data-math-diagram="exam"/);
          assert.ok(prompt.includes('aria-label="放大示意图"') && prompt.includes("<dialog"));
        }
      }
    }
    if (number >= 2) {
      const expected = number>=7 ? current.papers[number-1] : reviewed[number - 2];
      assert.equal(expected.number, number);
      verifyEditedStems(article, expected);
      const printable = await get(files + "student-" + number);
      assert.equal(printable.status, 200);
      assert.equal(digest(new Uint8Array(await printable.arrayBuffer())), expected.student);
    }
    const submitted = html.includes('aria-label="考试成绩"');
    assert.ok(html.includes('<dialog') && html.includes('aria-labelledby="sheet-title"') && html.includes('aria-label="第 50 题，'));
    assert.equal(html.includes('aria-label="逐题作答"'), !submitted);
    if (submitted) finished++;
    assert.equal((article.match(/class="exam-feedback /g) ?? []).length, submitted ? 50 : 0);
    assert.equal(html.includes(`href="${files}answers-${number}?download=1"`), submitted);
    const key = await get(files + "answers-" + number, { method: "HEAD" });
    assert.equal(key.status, submitted ? 200 : 403);
    const pdf = await get(files + "student-" + number, {headers:{...headers,Range:"bytes=0-4"}});
    assert.equal(pdf.status, 206);
    assert.equal(await pdf.text(), "%PDF-");
  }
  for (const id of ["pack","answers"]) {
    assert.equal(listing.includes(`href="${files}${id}?download=1"`), finished === 52);
    assert.equal((await get(files + id, {method:"HEAD"})).status, finished === 52 ? 200 : 403);
  }
  const lower = directory.replace("/final-exams","/six-lower/final");
  for(let n=7;n<=20;n++){
    const path=lower+"/"+n;
    const page=await get(path+"?edition=4");
    assert.equal(page.status,200,path);
    const html=await page.text();
    const choices=html.slice(html.indexOf('<section id="part-1"'),html.indexOf('<section id="part-2"'));
    assert.equal((choices.match(/class="exam-field answers-choice"/g)??[]).length,25,path);
    assert.equal((html.match(/<li id="q\d+"/g)??[]).length,50,path);
    const print=await get(path+"/print?edition=4");
    assert.equal(print.status,200,path);
    const sheet=await print.text();
    assert.match(sheet,/选择题.{0,90}50.{0,35}分/);
    assert.equal((sheet.match(/<article>/g)??[]).length,50,path);
  }
  const incomplete = await get("/api/math/final-exams/1", {method:"POST",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({revision:0,values:{}})});
  assert.equal(incomplete.status,400);
  const error = await incomplete.json();
  assert.deepEqual(Object.keys(error),["error"]);
  // Reject stale tabs before grading. Valid but incomplete submissions still return 400.
  for (const [number, edition, expected] of [
    [5, 1, 400], [5, 4, 409], [6, undefined, 409], [6, 1, 409], [6, 4, 400],
    [11, undefined, 409], [11, 2, 409], [11, 1, 400], [11, 4, 400],
    [41, 6, 400], [44, 6, 400], [45, 6, 400], [52, 6, 400], [52, 5, 409], [41, 5, 409], [7, 6, 409], [6, 5, 409], [7, 5, 400], [40, 5, 400], [31, 1, 409], [40, 2, 409], [31, 3, 409], [40, 3, 409], [40, 4, 400],
  ]) {
    const attempt = await get("/api/math/final-exams/" + number, {
      method: "POST", headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ revision: 0, values: {}, edition }),
    });
    assert.equal(attempt.status, expected);
    assert.deepEqual(Object.keys(await attempt.json()), ["error"]);
  }
  assert.equal((await get(files+"original",{method:"HEAD"})).status,404);
  for (const file of ["student-1","answers-10","pack"]) assert.equal((await get(files+file,{method:"HEAD",headers:{}})).status,401);
  const signedOut = await get(directory+"/1",{headers:{}});
  assert.doesNotMatch(await signedOut.text(),/class="exam-sheet"|id="q50"/);
  assert.equal((await get(files+"student-53")).status,404);
  const checked = directoryOnlyPaper3 ? 51 : 52;
  console.log("Verified " + checked + " interactive final exams, " + checked * 50 + " online questions, answer gates, PDF access and incomplete-submission protection on "+new URL(base).host);
  if (directoryOnlyPaper3) console.log("Math paper 3 verified by directory entry only.");
}
