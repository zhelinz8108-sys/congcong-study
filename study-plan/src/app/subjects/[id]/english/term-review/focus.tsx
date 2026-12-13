"use client";

import Image from "next/image";
import { useState } from "react";
import { Heading, Listen, Sample, Sound, type Chapter } from "./common";
import s from "@/components/term-review/review.module.css";

const frames = [
  { label: "昨天", when: "Yesterday", phrase: "I painted a can yellow.", note: "涂色的动作已经结束，paint 加上 -ed。" },
  { label: "此刻", when: "Now", phrase: "I am painting flowers on it.", note: "画花的动作正在进行，用 am 加 painting。" },
  { label: "明天", when: "Tomorrow", phrase: "I will put my pencils in it.", note: "说接下来会做的事，will 后用原形 put。" },
];

const tips = [
  ["有 be 动词，还是有动作？", "Was the play funny?", "Did you enjoy the play?", "第一句把 was 提前。第二句请 did 帮忙，enjoyed 就变回 enjoy。"],
  ["谁帮助谁？", "Who helped you?", "Who did you help?", "问做事的人，用 Who 加过去式。问接受帮助的人，用 did，后面接原形。"],
  ["经常做，还是正在做？", "She draws a picture every day.", "Look! She is drawing a picture.", "先判断意思。习惯用一般现在时，主语是 she，draw 要加 s。眼前的动作要用 is drawing。"],
  ["承诺、建议和能力", "I will turn off the tap.", "We should save water. We can use a cup.", "will 表示愿意去做，should 提建议，can 说明能做到。后面都跟动词原形。"],
  ["日期、星期和时刻", "I was born in May.", "My party starts at three on Sunday.", "年、月前常用 in，具体某天用 on，时刻用 at。写日期用序数词，读 21st May 时说 the twenty-first of May。"],
  ["代词放哪里？", "Pick up the bottles.", "Pick them up. Turn it off.", "宾语是名词时也能说 pick the bottles up。用 it 或 them 时，把代词放在中间。"],
  ["用 What 还是 How？", "What a clever idea!", "How clever you are!", "看感叹的中心。idea 是可数名词单数，前面用 What a。单独强调 clever 则用 How。"],
  ["以前不会，现在会了", "I couldn't read then, but I can read now.", "I read my first book last year.", "can、could 后面用原形，read 读 /riːd/。第二句讲过去做过的事，read 读 /red/。"],
];

const verbs = [
  ["不变形", "put → put    cut → cut    hit → hit    let → let"],
  ["换元音", "begin → began    give → gave    sing → sang    write → wrote    take → took    find → found"],
  ["结尾一起记", "buy → bought    bring → brought    think → thought    teach → taught    catch → caught"],
  ["再读一遍", "go → went    come → came    get → got    make → made    have → had    do → did    see → saw    say → said    tell → told    feel → felt    keep → kept    spend → spent"],
];

export function Focus({ units }: { units: Chapter[] }) {
  const [frame, setFrame] = useState(0);
  const scene = frames[frame];
  return <article className={s.focus}>
    <Heading n={1}>一个旧罐子，三个时间</Heading>
    <div className={s.paper}>
      <Image src="/english-term/tense.webp" width={2172} height={724} alt="女孩先把罐子涂成黄色，再画上花，最后用它装铅笔" unoptimized />
      <div className={s.timeline} role="group" aria-label="切换时间">
        {frames.map((part, i) => <button key={part.when} aria-pressed={frame === i} onClick={() => setFrame(i)}>
          {part.label}<span lang="en">{part.when}</span>
        </button>)}
      </div>
      <div className={s.explain} aria-live="polite">
        <Sample text={scene.phrase} />
        <p>{scene.note}</p>
      </div>
    </div>
    <Heading n={2}>放在一起比一比</Heading>
    <div className={s.paper}>
      {tips.map(([cue, a, b, tip], i) => <details className={s.rule} key={cue} open={i === 0}>
        <summary><span className={s.counter}>{i + 1}</span>{cue}</summary>
        <div className={s.explain}><Sample text={a} /><Sample text={b} /><p>{tip}</p></div>
      </details>)}
    </div>
    <Heading n={3}>动词变过去式</Heading>
    <div className={s.paper}>
      <div className={s.explain}>
        <b>规则变化，先看词尾</b>
        <p>一般加 -ed，如 play → played。以不发音的 e 结尾只加 d，如 live → lived。</p>
        <p>辅音字母加 y 结尾，把 y 改成 i 再加 -ed，如 study → studied。重读闭音节末尾只有一个辅音字母时，常双写再加 -ed，如 stop → stopped。</p>
      </div>
      {verbs.map(([cue, list]) => <details className={s.rule} key={cue}>
        <summary>{cue}</summary>
        <div className={s.verbList}>{list.split("    ").map(pair => <div key={pair} lang="en">{pair}<Listen text={pair.replace(" → ", ", ")} /></div>)}</div>
      </details>)}
    </div>
    <Heading n={4}>全册语音速查</Heading>
    <div className={s.paper}>
      {units.map(({ id, sound }) => <details className={s.rule} key={id}>
        <summary><span className={s.counter}>{id}</span>{id === 1 ? "ee 与过去式 -ed" : sound.label}</summary>
        <Sound sound={sound} unit={id} />
      </details>)}
    </div>
    <Heading n={5}>听读写，抓住线索</Heading>
    <section className={s.writing}>
      <h4>听力 · 最后选了什么？</h4>
      <Sample text="I wanted to walk, but it rained, so I took a bus." />
      <p>wanted 说起初的打算。听到 but 要留心，so 后面才是最后的选择。</p>
      <h4>阅读 · 原文能证明吗？</h4>
      <Sample text="Only Mia and Tom came by bike. Amy walked." />
      <p>题目说“三人都骑车”，先圈出 only 和 walked。艾米是走来的，不能选“全部”。</p>
      <h4>写作 · 写完读三遍</h4>
      <ol><li><span>1</span>读题目，人物、时间和要求写的事都齐了吗？</li>
        <li><span>2</span>圈出每一句的主语和动词，时态和单复数配得上吗？</li>
        <li><span>3</span>人名、月份、句首大写了吗？句末有没有标点？</li></ol>
    </section>
    <div className={s.buttons}><a className={s.primary} href="#exam">开始期末自测 →</a></div>
  </article>;
}
