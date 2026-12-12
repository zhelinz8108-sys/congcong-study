import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Word } from "@/lib/types";
import { groupWordBooks, practiceWords, type VocabularySummary } from "./vocabulary";

type Mode = "review" | "memorize";
type Session =
  | { status: "idle"; error?: string }
  | { status: "loading"; mode: Mode; bookName?: string }
  | { status: "ready"; mode: Mode; words: Word[]; bookName?: string };

export async function saveReview(wordId: string, quality: number) {
  const response = await fetch("/api/words/review", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ word_id: wordId, quality }),
  });
  if (!response.ok) throw new Error("复习记录未保存");
}

export function useVocabulary(id: string) {
  const [subject, setSubject] = useState<VocabularySummary | null>(null);
  const [summaryError, setSummaryError] = useState("");
  const [revision, setRevision] = useState(0);
  const [session, setSession] = useState<Session>({ status: "idle" });
  const pending = useRef<AbortController | null>(null);
  const refresh = useCallback(() => {
    setSummaryError("");
    setRevision(current => current + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function loadSummary() {
      try {
        const response = await fetch(`/api/subjects/${id}?summary=1&include_units=1`, { signal });
        if (!response.ok) throw new Error();
        const data: VocabularySummary = await response.json();
        if (!signal.aborted) setSubject(data);
      } catch {
        if (!signal.aborted) setSummaryError("词书加载失败，请重试。");
      }
    }
    void loadSummary();
    return () => controller.abort();
  }, [id, revision]);

  useEffect(() => () => {
    pending.current?.abort();
    pending.current = null;
  }, [id]);

  const wordBooks = useMemo(() => subject ? groupWordBooks(subject.units ?? [], subject) : [], [subject]);

  async function start(mode: Mode, bookName?: string) {
    if (pending.current) return;
    const request = new AbortController();
    pending.current = request;
    setSession({ status: "loading", mode, bookName });
    try {
      const endpoint = mode === "review" ? "words/review-queue" : "words";
      const res = await fetch(`/api/${endpoint}?subject_id=${encodeURIComponent(id)}`, { signal: request.signal });
      if (!res.ok) throw new Error();
      const { words } = await res.json();
      if (!Array.isArray(words)) throw new Error();
      if (!request.signal.aborted) {
        setSession({ status: "ready", mode, bookName, words: mode === "memorize" ? practiceWords(words, wordBooks) : words });
      }
    } catch {
      if (!request.signal.aborted) {
        setSession({ status: "idle", error: mode === "review" ? "复习列表加载失败，请重试。" : "背单词加载失败，请重试。" });
      }
    } finally {
      if (pending.current === request) pending.current = null;
    }
  }

  const finish = useCallback(() => {
    setSession({ status: "idle" });
    refresh();
  }, [refresh]);

  return { subject, summaryError, wordBooks, refresh, session, start, finish };
}
