"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEnglishLocked } from "@/lib/use-english-locked";
import type { directory, catalogue } from "@/server/english-six-b/course";
import s from "@/components/english-six.module.css";
import d from "./spring.module.css";
import { EnglishUnitCard } from "../../_home/english-unit-card";
import home from "../../_home/english-home.module.css";
import guide from "@/components/english-knowledge-guide.module.css";
import { prompts, lessonImage } from "./presentation";

export default function Directory({subject,lessons,papers}: {
  subject:string; lessons:typeof directory; papers:typeof catalogue;
}) {
  const params = useSearchParams();
  const raw = params.get("lesson") ?? "";
  const n = /^([1-9]|10|11)$/.test(raw) ? Number(raw) : 1;
  const {records,ready,error} = useEnglishLocked("six-b",subject);
  const base = `/subjects/${subject}/english/six-b`;
  const lesson = lessons[n-1];
  const rows = papers.filter(row=>row.unit===n);
  const switchTo = (value:number) => window.history.replaceState(null,"",`${base}?lesson=${value}`);
  const project = n > 8;
  return <main className={home.home}>
    <Link href={base + "/knowledge"} className={home.termReview} prefetch={false}>
      <Image src="/english-term/reading.webp" width={2021} height={778} alt="" loading="eager" unoptimized />
      <strong>六下英语知识点总结</strong>
      <small>译林版 · 8 个单元 · 2 个项目</small>
      <span>查知识点 <span aria-hidden="true">→</span></span>
    </Link>
    <nav className={`${guide.switcher} ${d.switcher}`} aria-label="六下目录">
      {["单元学习","综合项目","期中期末"].map((label,i)=>
        <button type="button" key={label} aria-pressed={i===(n<=8?0:n<=10?1:2)} onClick={()=>switchTo([1,9,11][i])}>
          {label}
        </button>)}
    </nav>
    {lesson ? <EnglishUnitCard label={project ? "六下综合项目" : "六下单元学习"} edition="六年级下册"
      unit={n} unitLabel={lesson.label} group={project ? "项目" : "单元"}
      options={lessons.filter(row => (row.number > 8) === project).map(row => ({
        number: row.number, name: row.label + " " + row.title,
      }))} select={switchTo}
      image={lessonImage(n)} alt={lesson.subtitle} title={lesson.subtitle}
      description={<div className={d.description}>
        <p lang="en">{lesson.title}</p>
        {prompts[n-1] && <p className={home.prompt}>{prompts[n-1]}</p>}
      </div>}
      learn={{ href: `${base}/${n}`, label: "知识精讲与听读" }}
      practice={{ href: `${base}/${n}/${project ? "practice" : "picture"}`, label: project ? "基础练习" : "练 5 题" }}>
      <details key={n} className={d.chapters}>
        <summary className={home.points}>
          <strong>第 {lesson.page} 页 · {lesson.words} 条词汇 · {lesson.phrases} 个短语</strong>
          <span>查看章节</span>
        </summary>
        {["核心词汇与用法","重点短语与搭配",...lesson.headings,...(n<=8?["学习方法"]:[])].map((heading,i)=>
          <Link key={i} href={`${base}/${n}#spring-${n}-s${i+1}`} prefetch={false}>{heading} →</Link>)}
      </details>
    </EnglishUnitCard> : <p className={s.eyebrow}>期中覆盖 Unit 1–4，期末覆盖 Unit 1–8。每卷均含两篇听力，按题提交后查看解析。</p>}
    <section className={d.practice}>
    <div className={s.sectionHead}><h2>{lesson?"同步练习":"原创模拟卷"}</h2><span>共 {rows.reduce((count,row)=>count+row.ids.length,0)} 题</span></div>
    {error && <p role="alert" className={s.warning}>{error}</p>}
    <div className={`${s.resourceList} ${d.resources}`}>{rows.map(row=>{
      const answers = row.ids.map(id=>records[id]?.feedback).filter(Boolean);
      const wrong = answers.filter(r=>r.correct===false).length;
      const href = `${base}/${n}/${row.slug}`;
      return <div key={row.slug} className={s.resource}>
        <div><Link href={href} prefetch={false}><strong>{row.title}{row.slug!=="picture" && ` · ${row.ids.length} 题`}</strong>
          <p>{row.topics.slice(0,3).join(" / ")}{row.topics.length>3?" 等":""}</p></Link>
          {ready && answers.length>0 && <small>已答 {answers.length} · 答对 {answers.filter(r=>r.correct).length} {wrong>0 && <Link className={s.back} href={href+"?mode=mistakes"}>回看 {wrong} 道错题</Link>}</small>}</div>
        <Link prefetch={false} href={href} className={s.secondary}>{answers.length===row.ids.length?"回顾":answers.length?"继续":"开始"} →</Link>
      </div>;
    })}</div>
    </section>
    <details className={d.outline}><summary>教材版本与题目来源</summary>
      <p>按译林出版社《英语》六年级下册（三年级起点）2014 年第 2 版、2025 年 12 月印次整理，ISBN 978-7-5447-2452-4。请核对第一单元是否为 The lion and the mouse。</p>
      <a href="https://basic.smartedu.cn/tchMaterial/detail?contentType=assets_document&contentId=2b63b996-3f8c-439a-bb0c-3f127c9507af&catalogType=tchMaterial&subCatalog=dzjc" target="_blank" rel="noreferrer">国家中小学智慧教育平台 · 查看教材 ↗</a>
      <p>讲解、插图和练习为配套编写。题型参考教材自测和公开的译林六上练习，模拟卷为原创。听力使用设备英文语音。</p>
      <a href="https://github.com/Xuu-zz/English-Grammar-quiz-66/blob/main/lianxi.html" target="_blank" rel="noreferrer">题型参考 · 首字母填空与句型转换 ↗</a>
    </details>
  </main>;
}
