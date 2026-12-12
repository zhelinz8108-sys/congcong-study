import { useCallback, useEffect, useRef, useState } from "react";
import { buildMathSpeechSegments, type SpeechPayload } from "@/lib/math-review-speech";

type SpeechTune = {
  rate: number;
  pitch: number;
  volume: number;
};

const preferredMathVoiceHints = [
  "xiaoxiao",
  "xiaoyi",
  "xiaohan",
  "xiaobei",
  "yunxi",
  "yunjian",
  "natural",
  "online",
  "neural",
  "microsoft",
  "huihui",
  "yaoyao",
];

const voicePenaltyHints = ["desktop", "legacy", "compact"];

function getMathVoiceScore(voice: SpeechSynthesisVoice): number {
  const name = `${voice.name} ${voice.voiceURI}`.toLowerCase();
  const voiceLang = voice.lang.toLowerCase();
  let score = 0;

  if (voiceLang === "zh-cn") {
    score += 120;
  } else if (voiceLang.startsWith("zh")) {
    score += 80;
  }

  preferredMathVoiceHints.forEach((hint, index) => {
    if (name.includes(hint)) {
      score += Math.max(48 - index * 3, 12);
    }
  });

  voicePenaltyHints.forEach((hint) => {
    if (name.includes(hint)) {
      score -= 16;
    }
  });

  if (!voice.localService) {
    score += 10;
  }

  return score;
}

function getMathVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return null;
  }

  const voices = window.speechSynthesis.getVoices();
  const matchingVoices = voices
    .filter((voice) => voice.lang.toLowerCase().startsWith("zh"))
    .sort((a, b) => getMathVoiceScore(b) - getMathVoiceScore(a));

  return matchingVoices[0] ?? null;
}

function getMathSpeechTune(): SpeechTune {
  return { rate: 0.9, pitch: 1.04, volume: 0.95 };
}

export function useReviewSpeech() {
  const [playingSpeechId, setPlayingSpeechId] = useState<string | null>(null);
  const [speechAvailable, setSpeechAvailable] = useState(false);
  const speechRunRef = useRef(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopGeneratedAudio = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) {
      return;
    }
    audio.onended = null;
    audio.onerror = null;
    audio.pause();
    audioRef.current = null;
  }, []);

  const playMathSpeech = (speechId: string, text: SpeechPayload, audioSrc?: string) => {
    const stopSpeechSynthesis = () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };

    if (playingSpeechId === speechId) {
      speechRunRef.current += 1;
      stopSpeechSynthesis();
      stopGeneratedAudio();
      setPlayingSpeechId(null);
      return;
    }

    if (audioSrc && typeof window !== "undefined") {
      speechRunRef.current += 1;
      const runId = speechRunRef.current;
      stopSpeechSynthesis();
      stopGeneratedAudio();

      const audio = new Audio(audioSrc);
      audioRef.current = audio;
      audio.preload = "auto";
      audio.onended = () => {
        if (speechRunRef.current === runId) {
          setPlayingSpeechId((current) => (current === speechId ? null : current));
          audioRef.current = null;
        }
      };
      audio.onerror = () => {
        if (speechRunRef.current === runId) {
          audioRef.current = null;
          setPlayingSpeechId((current) => (current === speechId ? null : current));
          playMathSpeech(speechId, text);
        }
      };

      setPlayingSpeechId(speechId);
      void audio.play().catch(() => {
        if (speechRunRef.current === runId) {
          audioRef.current = null;
          setPlayingSpeechId((current) => (current === speechId ? null : current));
          playMathSpeech(speechId, text);
        }
      });
      return;
    }

    if (
      typeof window === "undefined" ||
      !("speechSynthesis" in window) ||
      !("SpeechSynthesisUtterance" in window)
    ) {
      return;
    }

    const synth = window.speechSynthesis;

    speechRunRef.current += 1;
    const runId = speechRunRef.current;
    synth.cancel();
    stopGeneratedAudio();

    const voice = getMathVoice();
    const tune = getMathSpeechTune();
    const segments = buildMathSpeechSegments(text);

    const speakSegment = (index: number) => {
      if (speechRunRef.current !== runId) {
        return;
      }

      const segment = segments[index];
      if (!segment) {
        setPlayingSpeechId((current) => (current === speechId ? null : current));
        return;
      }

      const utterance = new SpeechSynthesisUtterance(segment.text);

      utterance.lang = "zh-CN";
      utterance.rate = tune.rate;
      utterance.pitch = tune.pitch;
      utterance.volume = tune.volume;
      if (voice) {
        utterance.voice = voice;
      }

      utterance.onend = () => {
        window.setTimeout(() => speakSegment(index + 1), segment.gapMs ?? 20);
      };
      utterance.onerror = () => {
        if (speechRunRef.current !== runId) return;
        setPlayingSpeechId((current) => (current === speechId ? null : current));
      };

      synth.speak(utterance);
    };

    setPlayingSpeechId(speechId);
    window.setTimeout(() => {
      speakSegment(0);
    }, 0);
  };

  useEffect(() => {
    const synth = window.speechSynthesis;
    const available = Boolean(synth && window.SpeechSynthesisUtterance);
    // Voice selection is performed at playback time. Loading a voice list in
    // the background must not cause the entire review panel to rerender.
    if (available) synth.getVoices();
    const ready = window.setTimeout(() => setSpeechAvailable(available), 0);
    return () => {
      window.clearTimeout(ready);
      speechRunRef.current += 1;
      stopGeneratedAudio();
      if (available) synth.cancel();
    };
  }, [stopGeneratedAudio]);

  return { playingSpeechId, speechAvailable, onPlaySpeech: playMathSpeech };
}
