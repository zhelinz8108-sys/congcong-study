import { useEffect, useRef, useState } from "react";

// Only the card that owns playback can release it on collapse or unmount.
let stopCurrent: (() => void) | undefined;

function getEnglishVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((voice) => voice.lang.toLowerCase().startsWith("en-us")) ??
    voices.find((voice) => voice.lang.toLowerCase().startsWith("en")) ??
    null
  );
}


export function useSentenceAudio() {
  const audioRef = useRef<HTMLAudioElement>(null);
  const owner = useRef<(() => void) | undefined>(undefined);
  const [playing, setPlaying] = useState<string | null>(null);
  const [error, setError] = useState("");

  function claim(key: string, pause: () => void) {
    stopCurrent?.();
    setPlaying(key);
    setError("");
    const release = () => {
      if (stopCurrent !== stop) return;
      owner.current = stopCurrent = undefined;
      setPlaying(null);
    };
    const stop = () => {
      release();
      pause();
    };
    owner.current = stopCurrent = stop;
    return release;
  }

  function speak(text: string, key: string, rate: number) {
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      setError("当前浏览器不支持朗读。");
      return;
    }
    if (playing === key) return owner.current?.();
    const synth = window.speechSynthesis;
    const release = claim(key, () => synth.cancel());
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = rate;
    utterance.voice = getEnglishVoice();
    utterance.onend = release;
    utterance.onerror = event => {
      release();
      if (event.error !== "canceled" && event.error !== "interrupted") setError("朗读失败，请重试。");
    };
    synth.speak(utterance);
  }

  function toggleSentence() {
    const el = audioRef.current;
    if (!el) return;
    if (!el.paused) {
      el.pause();
      el.currentTime = 0;
      return;
    }
    el.currentTime = 0;
    void el.play().catch(() => setError("播放失败，请重试。"));
  }

  function onPlay() {
    const el = audioRef.current;
    if (!el || el.paused) return;
    const release = claim("sentence", () => el.pause());
    el.addEventListener("pause", release, { once: true });
  }

  useEffect(() => () => owner.current?.(), []);
  return { audioRef, playing, error, speak, toggleSentence, onPlay };
}
