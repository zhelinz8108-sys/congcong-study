import { useCallback, useEffect, useRef, useState } from "react";
import type { Word } from "@/lib/types";

export function useWordPlayback() {
  const [playing, setPlaying] = useState<string | null>(null);
  const cancel = useRef<(() => void) | null>(null);
  const owner = useRef<string | null>(null);
  useEffect(() => () => { cancel.current?.(); }, []);

  const stopUnit = useCallback((unitId: string) => {
    if (owner.current !== unitId) return;
    cancel.current?.();
    owner.current = null;
    setPlaying(null);
  }, []);

  const playAll = useCallback((unitId: string, words: Word[]) => {
    cancel.current?.();
    if (playing === unitId || !words.length || !window.speechSynthesis) {
      setPlaying(null);
      return;
    }
    let index = 0;
    let pause: ReturnType<typeof setTimeout> | undefined;
    let utterance: SpeechSynthesisUtterance | undefined;
    const stop = () => {
      cancel.current = null;
      clearTimeout(pause);
      if (utterance) {
        utterance.onend = utterance.onerror = null;
        speechSynthesis.cancel();
      }
    };
    const speak = () => {
      if (cancel.current !== stop) return;
      const next = new SpeechSynthesisUtterance(words[index++].word);
      next.lang = "en-US";
      next.rate = 0.85;
      next.onend = next.onerror = () => {
        if (cancel.current !== stop) return;
        utterance = undefined;
        if (index < words.length) pause = setTimeout(speak, 2000);
        else {
          cancel.current = null;
          setPlaying(null);
        }
      };
      utterance = next;
      speechSynthesis.speak(next);
    };
    cancel.current = stop;
    owner.current = unitId;
    setPlaying(unitId);
    speak();
  }, [playing]);

  const playClip = useCallback((unitId: string, src: string, start: number, end: number) => {
    cancel.current?.();
    setPlaying(null);
    owner.current = unitId;
    const audio = new Audio(src);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = () => {
      clearTimeout(timer);
      audio.pause();
      if (cancel.current === stop) cancel.current = null;
    };
    cancel.current = stop;
    audio.currentTime = start;
    audio.play().then(() => {
      if (cancel.current === stop) timer = setTimeout(stop, Math.max(0, end - start) * 1000);
    }).catch(stop);
  }, []);

  return { playing, playAll, playClip, stopUnit };
}
