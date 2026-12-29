import type { SixPaper } from "@/lib/english-six";
import s from "./english-six.module.css";

// Print only the student paper. Omit saved answers, feedback and listening transcripts.
export default function EnglishSixPrint({paper}:{paper:SixPaper}) {
  return <>
    <button className={s.secondary} onClick={()=>window.print()}>打印空白卷</button>
    <article className={s.printSheet}>
      <h1>译林六下英语 · {paper.title}</h1>
      <p>姓名 ______________　 日期 ______________　 共 {paper.questions.length} 题</p>
      <p>第 1–10 题请在对应的在线试卷中播放听力。</p>
      {paper.questions.map(({id,topic,context,prompt,options,kind},i)=>{
        const previous = paper.questions[i-1];
        return <div key={id}>
          {previous?.topic!==topic && <h2>{topic}</h2>}
          {context && !topic.startsWith("听力") && previous?.context!==context && <p>{context}</p>}
          <section>
            <p>{i+1}. {options.length>0 && "（　　）"}{prompt.replace(/_{2,}/g,"__________")}</p>
            {options.map(o=><span key={o.id}>{o.id}. {o.text}</span>)}
            {kind==="writing" && Array.from({length:/书面表达|作文|写作/.test(topic)?8:2},(_,n)=><hr key={n}/>)}
            {kind==="fill" && !prompt.includes("__") && <hr/>}
          </section>
        </div>;
      })}
    </article>
  </>;
}
