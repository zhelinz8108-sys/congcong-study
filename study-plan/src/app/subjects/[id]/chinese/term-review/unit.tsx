import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Heading } from "@/components/term-review/navigation";
import type { Unit } from "@/lib/chinese-term/course";
import s from "@/components/term-review/review.module.css";
import c from "./chinese.module.css";

function WordCards({ words }: { words: Unit["words"] }) {
  const [spell, setSpell] = useState(false);
  const [shown, setShown] = useState<string[]>([]);
  return <div className={s.words}>
    <div className={s.switchRow}>
      <div className={s.toggle}>
        {["读准字音", "看音写词"].map((text, i) => <button key={text} aria-pressed={spell === !!i}
          onClick={() => { setSpell(!!i); setShown([]); }}>{text}</button>)}
      </div>
      <button className={s.textLink} onClick={() => setShown(shown.length === words.length ? [] : words.map(w => w[0]))}>
        {shown.length === words.length ? "全部遮住" : "全部揭晓"}
      </button>
    </div>
    {words.map(([word, sound, tip]) => {
      const visible = shown.includes(word);
      return <div key={word} className={c.flash}>
        <button aria-expanded={visible}
          onClick={() => setShown(visible ? shown.filter(w => w !== word) : [...shown, word])}>
          <b>{spell ? sound : word}</b>
          <span>{visible ? (spell ? word : sound) : "点开核对"}</span>
        </button>
        {visible && <p>{tip}</p>}
      </div>;
    })}
  </div>;
}

export function UnitReview({ unit, base, done, toggle, last }: {
  unit: Unit; base: string; done: boolean; toggle: () => void; last: boolean;
}) {
  const { id, title, look, hint, alt, passages, words, skill, reading, method, writingTopic, models, writing } = unit;
  const study = base + "/six/study/";
  return <article data-chinese-unit={id}>
    <section className={s.intro}>
      <div className={s.lead}>
        <div className={s.picture}>
          <Image src={id <= 4 ? "/chinese-term/first.webp" : "/chinese-term/second.webp"}
            width={1536} height={1024} alt={alt} unoptimized loading="eager"
            style={{ left: id % 2 === 0 ? "-100%" : "0", top: (id - 1) % 4 > 1 ? "-100%" : "0" }} />
        </div>
        <div className={s.sceneCopy}>
          <p>第 {id} 单元 <span>·</span> 看图说一说</p>
          <h2>{title}</h2>
          <div>{look}</div>
        </div>
      </div>
      <details className={s.rule}>
        <summary>想好了吗？看看一种说法</summary>
        <div className={s.explain}>{hint}</div>
      </details>
    </section>

    <Heading n={1}>课文回想</Heading>
    <div className={s.paper}>
      {passages.map(p => <details className={s.rule} key={p.id} data-recall={p.id}>
        <summary><span className={s.counter}>{p.id.startsWith("lesson-") ? p.id.slice(-2) : "园"}</span>{p.title}</summary>
        <div className={s.explain}>
          <p>{p.question}</p>
          <details className={c.answer}>
            <summary>看要点</summary>
            <p>{p.answer}</p>
          </details>
          <Link prefetch={false} className={s.textLink} href={study + p.id}>去做配套练习 →</Link>
        </div>
      </details>)}
    </div>

    <Heading n={2}>字词翻一翻</Heading>
    <WordCards words={words} />

    <Heading n={3}>阅读有方法</Heading>
    <div className={s.writing}>
      <h4>{skill.title}</h4>
      <p>{method}</p>
      <div className={s.links}>
        <Link prefetch={false} href={study + skill.id}>方法详解 →</Link>
        <Link prefetch={false} href={study + reading[0].id}>试读《{reading[0].title}》 →</Link>
      </div>
    </div>

    <Heading n={4}>动笔写一写</Heading>
    <div className={s.writing}>
      <h4>拓展练笔 · {writingTopic}</h4>
      <p>{writing[0]}</p>
      <details>
        <summary>看看示例片段</summary>
        <div>{writing[1]}</div>
      </details>
      <Link prefetch={false} className={s.textLink} href={study + models[0].id}>读范文《{models[0].title}》 →</Link>
    </div>
    <footer className={s.unitEnd}>
      <button aria-pressed={done} onClick={toggle}>
        <span aria-hidden="true">{done ? "✓" : ""}</span>{done ? "本单元已复习" : "标记已复习"}
      </button>
      <a className={s.primary} href={last ? "#exam" : "#unit-" + (id + 1)}>{last ? "期末自测" : "下一单元"} →</a>
    </footer>
  </article>;
}
