import { useEffect, useState } from "react";
import type { Word } from "@/lib/types";
import type { useWordPlayback } from "./use-word-playback";

type Props = {
  unitId: string;
  words: Word[];
  audioSrc?: string | null;
  playback: ReturnType<typeof useWordPlayback>;
};

export function UnitWords({ unitId, words, audioSrc, playback }: Props) {
  const [hidden, setHidden] = useState<"english" | "chinese" | null>(null);
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set());
  const isPlaying = playback.playing === unitId;
  const { stopUnit } = playback;
  useEffect(() => () => stopUnit(unitId), [stopUnit, unitId]);

  function toggle(id: string) {
    if (!hidden) return;
    setRevealed(previous => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return <div className="px-3 pb-3 border-t border-stone-100 pt-2">
    <div className="flex items-center justify-between mb-2">
      <div className="flex items-center gap-2">
        <p className="text-xs text-stone-400 font-medium">单词 ({words.length})</p>
        <button
          onClick={() => playback.playAll(unitId, words)}
          className={`w-6 h-6 rounded-full flex items-center justify-center text-xs transition-all ${
            isPlaying ? "bg-red-500 text-white animate-pulse" : "bg-emerald-500 text-white hover:bg-emerald-600 active:scale-90"
          }`}
          title={isPlaying ? "停止播放" : "自动朗读全部单词"}
        >{isPlaying ? "⏹" : "▶"}</button>
      </div>
      <div className="flex gap-1.5">
        {(["chinese", "english"] as const).map(language => {
          const chinese = language === "chinese";
          const active = hidden === language;
          const color = chinese
            ? active ? "bg-orange-500 text-white shadow-sm shadow-orange-200" : "text-stone-500 border border-stone-200 hover:border-orange-300 hover:text-orange-500"
            : active ? "bg-blue-500 text-white shadow-sm shadow-blue-200" : "text-stone-500 border border-stone-200 hover:border-blue-300 hover:text-blue-500";
          return <button key={language}
            onClick={() => { setHidden(active ? null : language); setRevealed(new Set()); }}
            className={`text-xs px-3 py-1 rounded-lg transition-all ${color}`}
          >{active ? "显示" : "遮住"}{chinese ? "中文" : "英文"}</button>;
        })}
      </div>
    </div>
    <div className="space-y-0.5">
      {words.map(word => {
        const masked = revealed.has(word.id) ? null : hidden;
        const start = word.audio_start;
        return <div key={word.id} className="flex items-center gap-2 py-0.5 text-sm">
          {start != null && audioSrc && <button
            aria-label="播放单词录音"
            onClick={() => playback.playClip(unitId, audioSrc, start, word.audio_end ?? start + 2)}
            className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0 hover:bg-emerald-600 active:scale-90 text-xs"
          >▶</button>}
          <button className="flex items-center text-left gap-2 flex-1" disabled={!hidden} onClick={() => toggle(word.id)}>
            <span className={`font-medium ${masked === "english" ? "bg-stone-200 text-transparent rounded select-none" : ""}`}>{word.word}</span>
            {word.phonetic && <span className={`text-xs text-stone-400 ${masked === "english" ? "invisible" : ""}`}>{word.phonetic}</span>}
            <span className={`text-stone-500 ${masked === "chinese" ? "bg-stone-200 text-transparent rounded select-none" : ""}`}>{word.meaning}</span>
          </button>
        </div>;
      })}
    </div>
  </div>;
}
