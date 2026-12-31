import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { brotliCompressSync } from "node:zlib";
import { PDFDocument } from "pdf-lib";
import AdmZip from "adm-zip";
import { verifyChoicePaper } from "./verify-math-choice-paper.mjs";
import puppeteer from "puppeteer-core";
import { renderQuestionFigure } from "./render-question-figure.mjs";
import { appRoot, loadHolidayTestModule as load } from "./holiday-math-test-utils.mjs";
const {halfChoicePaper} = await load("src/server/math-final-choices.ts");
const {examGroupsFor,finalExamSections,formatChoiceFractions,displayExamNumber,finalExamOrder,isSourceExam} = await load("src/lib/math-final-exams.ts");
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const esc = s => String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
const name = (n,label) => label+"/第"+String(n).padStart(2,"0")+"卷-"+label+".pdf";

export function printable(paper,number,solutions,font,term="六上") {
  const title = term+"数学期末模拟 · 第 "+(term==="六上"?displayExamNumber(number):number)+" 套"+(isSourceExam(number)?" · 教辅原题":"");
  const sectionNames=finalExamSections(number);
  const sections=examGroupsFor(paper.questions).map(([a,b],i)=>{
    const rows=paper.questions.slice(a,b).map((q,j)=>{
      const n=a+j+1,key=paper.keys[n-1];
      const figure=q.figure ?? (term==="六上" && number<=10 ? renderQuestionFigure({stem:q.stem}).match(/<svg\b[\s\S]*?<\/svg>/)?.[0] : "");
      const controls=q.fields.map(f=>f.options ? (f.label && f.label!=="选择答案" ? "<small>"+esc(f.label)+"</small>" : "")+'<div class="opts">'+f.options.map(o=>'<span><b>'+(o.html===esc(o.value)?'':esc(o.value)+'.')+'</b> '+formatChoiceFractions(o.html)+'</span>').join('')+'</div>' : '<span class="blank">'+esc(f.label)+' ______ '+esc(f.unit??"")+'</span>').join("");
      return '<article data-section="'+i+'"><div class="stem"><b>'+n+'.</b> '+q.stem+'</div>'+(figure ? '<figure>'+figure+'</figure>':'')+(q.choiceHint ? '<small>'+esc(q.choiceHint)+'</small>':'')+
        (solutions ? '<p><b>答案　</b>'+key.answer+'</p><p><b>解析　</b>'+key.explanation+'</p>'+(key.figure?'<figure>'+key.figure+'</figure>':'') : controls+(i>=2?'<div class="work"></div>':''))+'</article>';
    }).join("");
    return '<section><h2>'+sectionNames[i]+'　'+(b-a)+' 题 · '+2*(b-a)+' 分</h2>'+rows+'</section>';
  }).join("");
  return '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; font-src data:; img-src data:"><title>'+title+'</title><style>@font-face{font-family:School;src:url(data:font/woff;base64,'+font+')}@page{size:A4;margin:13mm 16mm 16mm}*{box-sizing:border-box}body{font:11pt/1.5 School,sans-serif;color:#141414}h1{font-size:19pt;margin:0}header{border-bottom:1pt solid;padding-bottom:6pt}h2{font-size:13pt;margin:10pt 0 3pt;break-after:avoid}article{break-inside:avoid;padding:4pt 0 6pt}article p{margin:3pt 0}.stem>b{margin-right:4pt}figure{margin:3pt 0}svg{max-width:100%;width:auto;height:auto;max-height:155pt}svg text{font-family:School,sans-serif!important}.opts{display:flex;flex-wrap:wrap;gap:2pt 16pt;margin:2pt 0 0 13pt}.opts span{min-width:47pt}.blank{display:inline-block;margin:4pt 8pt 0 0}.work{height:13pt}math{font-size:1.05em}.bank-row math,.opts .katex math{font-size:1.19em}.exam-frac,.frac{display:inline-flex;vertical-align:middle;flex-direction:column;align-items:center;line-height:1.1}.exam-frac>:first-child,.frac>:first-child{border-bottom:1px solid}.stem>b+.bank-row{display:inline}.bank-chart svg{max-height:245pt}.bank-row{display:block;margin:2pt 0}.bank-chart{display:block;max-width:100%;text-align:center}.bank-slot{display:inline-block;min-width:2em;border-bottom:1pt solid;text-align:center}.bank-chart table{margin:auto}table{border-collapse:collapse}td,th{border:1px solid;padding:2pt 4pt}</style></head><body><header><h1>'+title+' · '+(solutions?'答案解析':'学生卷')+'</h1>50 题 · 每题 2 分 · 满分 100 分　　25 道选择题'+(solutions?'':'<div>姓名 ______________　日期 ______________</div>')+'</header>'+sections+'</body></html>';
}
export async function withPrintPage(render) {
  const tmp=await mkdtemp(path.join(os.tmpdir(),"math-choice-print-")), previous=process.env.TMPDIR;
  let browser;
  try {
    process.env.TMPDIR=tmp;
    const chromium=(await import("@sparticuz/chromium")).default;
    chromium.setGraphicsMode=false;
    const installed=process.env.MATH_PRINT_CHROME || ["/usr/bin/chromium","/usr/bin/google-chrome"].find(existsSync);
    const executablePath=installed || await chromium.executablePath();
    browser=await puppeteer.launch({executablePath,headless:true,pipe:true,userDataDir:path.join(tmp,"profile"),
      args:installed ? ["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"] : chromium.args,
      env:{PATH:process.env.PATH,LANG:"C.UTF-8",HOME:tmp,TMPDIR:tmp, ...(process.env.LD_LIBRARY_PATH?{LD_LIBRARY_PATH:process.env.LD_LIBRARY_PATH}:{})}});
    const page=await browser.newPage();
    await page.setOfflineMode(true);
    const font=(await readFile(path.join(appRoot,"scripts/print-font/SchoolPrint.woff"))).toString("base64");
    return await render(async (paper,n,solutions,term) => {
      await page.setContent(printable(paper,n,solutions,font,term),{waitUntil:"load"});
      await page.evaluate(()=>document.fonts.ready.then(()=>true));
      assert.equal(await page.$$eval("article",els=>els.length),50);
      if (!solutions) {
        const count=await page.$$eval("article",items=>items.filter(q=>q.querySelector(".opts") && !q.querySelector(".blank")).length);
        assert.equal(count,25);
        assert.equal(await page.$$eval('article[data-section="0"]',items=>items.filter(q=>q.querySelector(".opts") && !q.querySelector(".blank")).length),25);
      }
      return Buffer.from(await page.pdf({format:"A4",preferCSSPageSize:true,printBackground:true,tagged:false,
        displayHeaderFooter:true,headerTemplate:"<span></span>",footerTemplate:'<div style="width:100%;text-align:center;font:9px sans-serif"><span class="pageNumber"></span> / <span class="totalPages"></span></div>'}));
    });
  } finally {
    try { await browser?.close(); } finally {
      if (previous===undefined) delete process.env.TMPDIR; else process.env.TMPDIR=previous;
      await rm(tmp,{recursive:true,force:true});
    }
  }
}
export async function choicePrintAssets(book,oldArchive,save,replace,root) {
  const {compileSourceFinals}=await import("./compile-source-finals.mjs");
  const originals=await compileSourceFinals();
  const assessment={id:"math-source-assessment",sha256:"",parts:1};
  await save(assessment,brotliCompressSync(Buffer.from(JSON.stringify(originals))));
  const printPack=new AdmZip(),papers=[], meta=[], labels=["学生卷","答案解析"];
  const combined=await Promise.all(labels.map(()=>PDFDocument.create()));
  await withPrintPage(async render=>{
    for (const n of finalExamOrder) {
      console.log("Final choice print paper "+n);
      const source=book[n-1], paper=isSourceExam(n) ? originals[n-41] : n<7 ? source : halfChoicePaper(source,n);
      if (n>=7 && !isSourceExam(n)) verifyChoicePaper(source,paper,n);
      const item={number:n,files:{},stems:hash(JSON.stringify(paper.questions.map(q=>q.stem)))};
      for(const [i,label] of labels.entries()){
        const filename=name(displayExamNumber(n),label);
        const bytes=n<7 ? oldArchive.readFile(filename) : await render(paper,n,i===1);
        assert.ok(bytes?.subarray(0,5).equals(Buffer.from("%PDF-")));
        const doc=await PDFDocument.load(bytes);
        assert.ok(doc.getPageCount()>=1);
        for(const page of await combined[i].copyPages(doc,doc.getPageIndices())) combined[i].addPage(page);
        printPack.addFile(filename,bytes);
        if(n>=7){
          const kind=i===0?"student":"answers";
          const resource={id:"math-choice-paper-"+n+"-"+kind,sha256:"",parts:1};
          await save(resource,bytes);
          item.files[kind]=resource;
        }
        item[i===0?"student":"answers"]=hash(bytes);
      }
      papers[n-1]=item;
    }
  });
  for (const [i,kind] of ["student","answers","pack"].entries()) {
    const asset={id:"math-choice-print-"+kind,sha256:"",parts:1};
    await save(asset,i<2 ? Buffer.from(await combined[i].save()) : printPack.toBuffer());
    meta.push(asset);
  }
  await replace(path.join(root,"src/data/math-final-choice-print.json"),{assets:[...meta,assessment],papers});
}
