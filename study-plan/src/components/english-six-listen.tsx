"use client";

import { useEnglishKnowledgeSpeech } from "./use-english-knowledge-speech";
import { chunkEnglishSpeech } from "@/lib/english-six-knowledge-speech";
import s from "./english-six.module.css";

export default function EnglishSixListen({text, complete}: {text:string;complete:boolean}) {
  const speech = useEnglishKnowledgeSpeech(text);
  const playing = speech.status === "playing" || speech.status === "loading";
  return <section className={s.passage} aria-label="听力材料">
    <div className={s.stages}>
      <button disabled={!speech.supported} onClick={()=>playing ? speech.stop() : speech.play([{id:"story",text,chunks:chunkEnglishSpeech(text)}])}>
        {playing ? "停止播放" : "▶ 播放听力"}
      </button>
      <select aria-label="听力语速" value={speech.rate} onChange={e=>speech.setRate(Number(e.target.value) as 0.75|1|1.25)}>
        <option value="0.75">慢速</option><option value="1">正常</option><option value="1.25">快速</option>
      </select>
    </div>
    <small>{!speech.supported || speech.error ? "设备朗读不可用，可以请家长朗读原文。" : "设备合成语音 · 每篇 5 题，可反复播放。"}</small>
    {(complete || !speech.supported || speech.error) && <details><summary>听力原文</summary><p lang="en">{text}</p></details>}
  </section>;
}
