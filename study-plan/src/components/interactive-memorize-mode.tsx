"use client";
import { finishPracticeRound } from "@/lib/practice-round";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { loadCloudState } from "@/lib/cloud-progress";
import { useEnglishLocked } from "@/lib/use-english-locked";
import { getSentenceText } from "@/lib/sentences";
import type { Unit, Word } from "@/lib/types";
import { VocabularyCover } from "./vocabulary-cover";
import styles from "./interactive-memorize-mode.module.css";

type PracticeMode = "en-zh" | "zh-en";
type PracticeScope = "all" | "due" | "mistakes";
type SessionSize = 100 | 200 | 300 | 500 | 800 | 1000 | "all";

type SentenceInfo = {
  english: string;
  chinese: string;
};

type UnitWithSummary = Unit & {
  word_count?: number;
  sentenceText?: SentenceInfo | null;
  sentence_text?: string | null;
  custom?: boolean;
};

export type InteractiveWordBook = {
  groupName: string;
  units: UnitWithSummary[];
  totalWords: number;
};

type PracticeEntry = {
  word: Word;
  unit: UnitWithSummary;
  sentenceNumber: number;
  sentenceLabel: string;
  sourceLabel: string;
  sentenceText: SentenceInfo | null;
};

type AnswerRecord = {
  entry: PracticeEntry;
  selectedId: string | null;
  selectedText: string;
  answerText: string;
  correct: boolean;
  skipped: boolean;
};

type SessionHistoryRecord = {
  id: string;
  date: string;
  bookName: string;
  mode: PracticeMode;
  filter: string;
  target: number;
  asked: number;
  correct: number;
  wrong: number;
  accuracy: number;
  completed: boolean;
};

const SESSION_SIZE_OPTIONS: Exclude<SessionSize, "all">[] = [100, 200, 300, 500, 800, 1000];
const AUTO_NEXT_DELAY_MS = 900;
const AUTO_NEXT_KEY = "study-plan-interactive-vocab-auto-next";

const POS_TAGS = [
  "限定词",
  "感叹词",
  "缩略词",
  "情态",
  "名词",
  "动词",
  "形容词",
  "副词",
  "介词",
  "连词",
  "代词",
  "冠词",
  "数词",
  "名",
  "动",
  "形",
  "副",
  "介",
  "连",
  "代",
  "冠",
  "数",
];

function cleanMeaning(value: string | null | undefined) {
  const posPattern = POS_TAGS.join("|");
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(
      new RegExp(`(^|\\s)(?:${posPattern})(?:\\s*/\\s*(?:${posPattern}))*\\s+`, "g"),
      (match, prefix) => (prefix ? "；" : "")
    )
    .replace(/\b(?:vt|vi|adj|adv|prep|pron|conj|aux|num|art|interj|modal|n|v|a|ad)\.?\b/gi, " ")
    .replace(/[；;，,、]+/g, "；")
    .replace(/\s*；\s*/g, "；")
    .replace(/；{2,}/g, "；")
    .replace(/^；|；$/g, "")
    .trim();
}

function sortUnits(a: UnitWithSummary, b: UnitWithSummary) {
  if (a.sort_order !== b.sort_order) return a.sort_order - b.sort_order;
  return a.created_at.localeCompare(b.created_at);
}

function sortEntries(a: PracticeEntry, b: PracticeEntry) {
  if (a.unit.sort_order !== b.unit.sort_order) return a.unit.sort_order - b.unit.sort_order;
  if (a.word.sort_order !== b.word.sort_order) return a.word.sort_order - b.word.sort_order;
  return a.word.created_at.localeCompare(b.word.created_at);
}

function shuffleList<T>(items: T[]) {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const next = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[next]] = [copy[next], copy[index]];
  }
  return copy;
}

function isWordDue(word: Word) {
  if (!word.next_review) return true;
  const time = new Date(word.next_review.replace(" ", "T")).getTime();
  return Number.isNaN(time) || time <= Date.now();
}

function parseSentenceText(unit: UnitWithSummary): SentenceInfo | null {
  const canonicalSentence = getSentenceText(unit.name, unit.group_name);
  if (canonicalSentence) return canonicalSentence;
  if (unit.sentenceText) return unit.sentenceText;

  const raw = unit.sentence_text;
  if (!raw) return getSentenceText(unit.name, unit.group_name);

  try {
    const parsed = JSON.parse(raw) as Partial<SentenceInfo>;
    if (parsed.english || parsed.chinese) {
      return {
        english: parsed.english ?? "",
        chinese: parsed.chinese ?? "",
      };
    }
  } catch {
    const [english, ...rest] = raw.split("\n");
    if (english || rest.length) {
      return {
        english: english ?? "",
        chinese: rest.join("\n"),
      };
    }
  }

  return null;
}

function getEnglishVoice() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((voice) => /en-US/i.test(voice.lang)) ??
    voices.find((voice) => /^en/i.test(voice.lang)) ??
    null
  );
}

function readIdSet(key: string) {
  if (typeof window === "undefined") return new Set<string>();
  try {
    const value = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    return new Set(Array.isArray(value) ? value.filter((item) => typeof item === "string") : []);
  } catch {
    return new Set<string>();
  }
}

function readHistory(key: string) {
  if (typeof window === "undefined") return [] as SessionHistoryRecord[];
  try {
    const value = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? (value as SessionHistoryRecord[]) : [];
  } catch {
    return [];
  }
}

function formatSessionDate(value: string) {
  return new Date(value).toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function modeLabel(mode: PracticeMode) {
  return mode === "en-zh" ? "英文选中文" : "中文选英文";
}

function answerText(entry: PracticeEntry, mode: PracticeMode) {
  return mode === "en-zh" ? cleanMeaning(entry.word.meaning) : entry.word.word.trim();
}

function questionText(entry: PracticeEntry, mode: PracticeMode) {
  return mode === "en-zh" ? entry.word.word.trim() : cleanMeaning(entry.word.meaning);
}

function optionKey(entry: PracticeEntry, mode: PracticeMode) {
  return answerText(entry, mode).toLowerCase();
}

function buildOptions(current: PracticeEntry, entries: PracticeEntry[], mode: PracticeMode) {
  const correct = optionKey(current, mode);
  const sameSentence = entries.filter((entry) => entry.unit.id === current.unit.id && entry.word.id !== current.word.id);
  const rest = entries.filter((entry) => entry.unit.id !== current.unit.id && entry.word.id !== current.word.id);
  const candidates = [...shuffleList(sameSentence), ...shuffleList(rest)];
  const used = new Set([correct]);
  const options = [current];

  for (const candidate of candidates) {
    const key = optionKey(candidate, mode);
    if (!key || used.has(key)) continue;
    used.add(key);
    options.push(candidate);
    if (options.length === 4) break;
  }

  return shuffleList(options);
}

function selectEntries(entries: PracticeEntry[], shuffle: boolean, size: SessionSize) {
  const limit = size === "all" ? entries.length : size;
  return shuffle ? shuffleList(entries).slice(0, limit) : entries.slice(0, limit).sort(sortEntries);
}

function accuracy(answers: AnswerRecord[]) {
  if (!answers.length) return 0;
  return Math.round((answers.filter((answer) => answer.correct).length / answers.length) * 100);
}

function scopeLabel(scope: PracticeScope) {
  if (scope === "due") return "今日待复习";
  if (scope === "mistakes") return "错题复习";
  return "全部词条";
}

function selectedSentenceLabel(selectedUnitIds: Set<string>, activeBook: InteractiveWordBook | null) {
  if (!activeBook || selectedUnitIds.size === 0 || selectedUnitIds.size === activeBook.units.length) {
    return "全部句子";
  }
  if (selectedUnitIds.size === 1) {
    const unitId = [...selectedUnitIds][0];
    const sortedUnits = [...activeBook.units].sort(sortUnits);
    const index = sortedUnits.findIndex((unit) => unit.id === unitId);
    return index >= 0 ? `Sentence ${String(index + 1).padStart(2, "0")}` : "已选 1 句";
  }
  return `已选 ${selectedUnitIds.size} 句`;
}

const iconPaths = {
  back: "M20 12H4m7-7-7 7 7 7",
  next: "M4 12h16m-7-7 7 7-7 7",
  switch: "M4 8h16m-4-4 4 4-4 4M20 16H4m4-4-4 4 4 4",
  check: "m5 12 4.5 4.5L19 7",
  cross: "m6 6 12 12M18 6 6 18",
  down: "m6 9 6 6 6-6",
  speaker: "M11 4 6 9H3v6h3l5 5zM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14",
  settings: "M3 7h3m5 0h10M3 17h10m5 0h3M6 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0ZM13 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0Z",
  search: "M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0ZM15 15l6 6",
  history: "M3 11a9 9 0 1 1 2 7M3 6v5h5m4-4v5l3 2",
  retry: "M4 9a8.5 8.5 0 1 1 1 8M4 4v5h5",
  book: "M12 6C9 4 5 4 2 5v13c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v13",
};

function Icon({ name, size = 18 }: { name: keyof typeof iconPaths; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={iconPaths[name]} />
  </svg>;
}

function PracticeHistory({ history, limit }: { history: SessionHistoryRecord[]; limit: number }) {
  return <details className={styles.disclosure}>
    <summary><Icon name="history" />历史练习汇总（旧记录）<Icon name="down" /></summary>
    <p className={styles.hint}>{history.length ? "旧成绩单独保留，不计入本轮。" : "暂无历史成绩。"}</p>
    {history.slice(0, limit).map(record => (
      <div className={styles.historyRow} key={record.id}>
        <strong>{record.accuracy}%</strong>
        <span>{record.bookName}<small>{formatSessionDate(record.date)} · {record.filter}</small></span>
        <span>{record.correct}/{record.asked}</span>
      </div>
    ))}
  </details>;
}

function Medal() {
  return <svg aria-hidden="true" width="100" height="88" viewBox="0 0 100 88" fill="none"
    stroke="#19584d" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
    <path d="M31 50 22 78l13-4 8 10 9-31M69 50l9 28-13-4-8 10-9-31" fill="#7fd1b7" />
    <circle cx="50" cy="34" r="29" fill="#ffda76" />
    <circle cx="50" cy="34" r="23" fill="#fff4c3" stroke="#efb13e" />
    <path d="m50 17 5.1 10.5 11.6 1.7-8.4 8.2 2 11.5L50 43.5l-10.3 5.4 2-11.5-8.4-8.2 11.6-1.7Z" fill="#ffce56" />
    <path d="M6 29h8M13 12l5 6M85 42l7 3M90 10v12m-6-6h12M9 49v7m-4-3h8" stroke="#e8ac37" strokeWidth="3" />
  </svg>;
}

export function InteractiveMemorizeMode({
  subjectId,
  subjectName,
  initialBookName,
  books,
  words,
  onFinish,
  onReview,
}: {
  subjectId: string;
  subjectName: string;
  initialBookName?: string;
  books: InteractiveWordBook[];
  words: Word[];
  onFinish: () => void;
  onReview: (wordId: string, quality: number) => Promise<void>;
}) {
  const mistakeKey = `study-plan-interactive-vocab-mistakes:${subjectName}`;
  const historyKey = `study-plan-interactive-vocab-history:${subjectName}`;
  const entriesByBook = useMemo(() => {
    const result = new Map<string, PracticeEntry[]>();

    for (const book of books) {
      const sortedUnits = [...book.units].sort(sortUnits);
      const unitById = new Map(sortedUnits.map((unit, index) => [unit.id, { unit, index }]));
      const bookEntries = words
        .filter((word) => word.unit_id && unitById.has(word.unit_id))
        .map((word) => {
          const unitInfo = unitById.get(word.unit_id!)!;
          const sentenceNumber = unitInfo.index + 1;
          const sentenceLabel = `Sentence ${String(sentenceNumber).padStart(2, "0")}`;
          const sentenceText = parseSentenceText(unitInfo.unit);
          return {
            word,
            unit: unitInfo.unit,
            sentenceNumber,
            sentenceLabel,
            sourceLabel: `${sentenceLabel} · ${unitInfo.unit.group_name || book.groupName}`,
            sentenceText,
          };
        })
        .filter((entry) => entry.word.word.trim() && cleanMeaning(entry.word.meaning))
        .sort(sortEntries);

      result.set(book.groupName, bookEntries);
    }

    return result;
  }, [books, words]);

  const [activeBook, setActiveBook] = useState<InteractiveWordBook | null>(() => {
    if (!initialBookName || (entriesByBook.get(initialBookName)?.length ?? 0) < 2) return null;
    return books.find(book => book.groupName === initialBookName) ?? null;
  });
  const [sessionId, setSessionId] = useState<string | null>(() => activeBook ? crypto.randomUUID() : null);
  const locked = useEnglishLocked("vocab", subjectId, sessionId);

  const [mode, setMode] = useState<PracticeMode>("en-zh");
  const [scope, setScope] = useState<PracticeScope>("all");
  const [selectedUnitIds, setSelectedUnitIds] = useState<Set<string>>(new Set());
  const [shuffle, setShuffle] = useState(true);
  const [sessionSize, setSessionSize] = useState<SessionSize>(100);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [draftSelectedId, setSelectedId] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [legacyMistakeIds, setMistakeIds] = useState<Set<string>>(() => readIdSet(mistakeKey));
  const [history, setHistory] = useState<SessionHistoryRecord[]>(() => readHistory(historyKey));
  const [search, setSearch] = useState("");
  const [saveError, setSaveError] = useState("");
  const [pendingSaves, setPendingSaves] = useState(0);
  const [autoNext, setAutoNext] = useState(() => {
    try {
      return typeof window === "undefined" || window.localStorage.getItem(AUTO_NEXT_KEY) !== "0";
    } catch {
      return true;
    }
  });
  const [advanceQuestionId, setAdvanceQuestionId] = useState<string | null>(null);
  const questionVersion = useRef(0);
  const submitting = useRef(false);
  const workspace = useRef<HTMLDivElement>(null);
  const settings = useRef<HTMLElement>(null);

  const showQuestion = useCallback(() => {
    workspace.current?.scrollTo({ top: 0 });
  }, []);

  const resetQuestionState = useCallback(() => {
    questionVersion.current += 1;
    submitting.current = false;
    setAdvanceQuestionId(null);
    setSelectedId(null);
    setSaveError("");
    setPendingSaves(0);
  }, []);

  const goToNextQuestion = useCallback(() => {
    resetQuestionState();
    setCurrentIdx((index) => index + 1);
    showQuestion();
  }, [resetQuestionState, showQuestion]);

  useEffect(() => {
    let active = true;
    void Promise.all([
      loadCloudState<string[]>("vocab:interactive:mistakes:v1", mistakeKey, []),
      loadCloudState<SessionHistoryRecord[]>("vocab:interactive:history:v1", historyKey, []),
    ]).then(([savedMistakes, savedHistory]) => {
      if (!active) return;
      setMistakeIds(new Set(savedMistakes));
      setHistory(savedHistory.slice(0, 30));
    });
    return () => {
      active = false;
    };
  }, [historyKey, mistakeKey]);

  const mistakeIds = useMemo(() => {
    const result = new Set([...legacyMistakeIds, ...locked.mistakeWordIds]);
    for (const record of Object.values(locked.records)) {
      if (record.feedback.correct === false) result.add(record.id.replace(/^(?:en-zh|zh-en):/, ""));
    }
    for (const word of words) {
      if (word.previous_word_ids?.some(id => result.has(id))) result.add(word.id);
    }
    return result;
  }, [legacyMistakeIds, locked.mistakeWordIds, locked.records, words]);

  const activeEntries = useMemo(
    () => (activeBook ? entriesByBook.get(activeBook.groupName) ?? [] : []),
    [activeBook, entriesByBook]
  );

  const filteredActiveEntries = useMemo(() => {
    return activeEntries.filter((entry) => {
      if (scope === "due" && !isWordDue(entry.word)) return false;
      if (scope === "mistakes" && !mistakeIds.has(entry.word.id)) return false;
      if (selectedUnitIds.size > 0 && !selectedUnitIds.has(entry.unit.id)) return false;
      return true;
    });
  }, [activeEntries, mistakeIds, scope, selectedUnitIds]);

  const [sessionEntries, setSessionEntries] = useState(() => selectEntries(filteredActiveEntries, shuffle, sessionSize));
  const current = sessionEntries[currentIdx] ?? null;
  const currentRecord = current ? locked.records[`${mode}:${current.word.id}`] : undefined;
  const answered = !!currentRecord;
  const answers = useMemo<AnswerRecord[]>(() => sessionEntries.flatMap(entry => {
    const record = locked.records[`${mode}:${entry.word.id}`];
    if (!record) return [];
    return [{ entry, selectedId: null, selectedText: String(record.response), answerText: record.feedback.answer,
      correct: record.feedback.correct === true, skipped: false }];
  }), [sessionEntries, mode, locked.records]);
  const questionOptions = useMemo(
    () => current ? buildOptions(current, activeEntries, mode) : [],
    [activeEntries, current, mode]
  );
  const savedResponse = typeof currentRecord?.response === "string" ? currentRecord.response : "";
  const currentOptions = useMemo(
    () => {
      if (!current) return [];
      const options = [...questionOptions];
      // Restore the originally selected distractor as well as the immutable response.
      const selected = activeEntries.find(entry => answerText(entry, mode) === savedResponse);
      if (selected && !options.some(entry => answerText(entry, mode) === savedResponse)) {
        const replace = options.findIndex(entry => entry.word.id !== current.word.id);
        if (replace >= 0) options[replace] = selected;
      }
      return options;
    },
    [activeEntries, current, mode, questionOptions, savedResponse]
  );
  const selectedId = currentRecord
    ? currentOptions.find(entry => answerText(entry, mode) === currentRecord.response)?.word.id ?? null
    : draftSelectedId;

  useEffect(() => {
    if (!autoNext || !current || advanceQuestionId !== `${mode}:${current.word.id}` ||
      currentRecord?.feedback.correct !== true || pendingSaves > 0) return;
    const version = questionVersion.current;
    const timer = setTimeout(() => {
      if (questionVersion.current === version) goToNextQuestion();
    }, AUTO_NEXT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [autoNext, current, mode, advanceQuestionId, currentRecord?.feedback.correct, pendingSaves, goToNextQuestion]);

  const correctCount = answers.filter((answer) => answer.correct).length;
  const wrongCount = answers.length - correctCount;
  const currentAccuracy = accuracy(answers);
  const progress = sessionEntries.length
    ? Math.round((answers.length / sessionEntries.length) * 100)
    : 0;
  const visibleWords = useMemo(() => {
    const query = search.trim().toLowerCase();
    const pool = sessionEntries.length ? sessionEntries : filteredActiveEntries;
    if (!query) return pool;
    return pool.filter((entry) => {
      const text = `${entry.word.word} ${entry.word.phonetic} ${entry.word.meaning} ${cleanMeaning(entry.word.meaning)}`.toLowerCase();
      return text.includes(query);
    });
  }, [filteredActiveEntries, search, sessionEntries]);

  const bookStats = books.map((book) => {
    const bookEntries = entriesByBook.get(book.groupName) ?? [];
    const due = bookEntries.filter((entry) => isWordDue(entry.word)).length;
    const mastered = bookEntries.filter((entry) => entry.word.mastered >= 1).length;
    const mistakes = bookEntries.filter((entry) => mistakeIds.has(entry.word.id)).length;
    return { book, entries: bookEntries, due, mastered, mistakes };
  });

  function startSession(
    overrides: {
      book?: InteractiveWordBook | null;
      scope?: PracticeScope;
      selectedUnitIds?: Set<string>;
      shuffle?: boolean;
      sessionSize?: SessionSize;
    } = {}
  ) {
    const sourceBook = overrides.book ?? activeBook;
    const sourceEntries = sourceBook ? entriesByBook.get(sourceBook.groupName) ?? [] : activeEntries;
    const nextScope = overrides.scope ?? scope;
    const nextSelectedUnitIds = overrides.selectedUnitIds ?? selectedUnitIds;
    const nextShuffle = overrides.shuffle ?? shuffle;
    const nextSessionSize = overrides.sessionSize ?? sessionSize;
    const nextFilteredEntries = sourceEntries.filter((entry) => {
      if (nextScope === "due" && !isWordDue(entry.word)) return false;
      if (nextScope === "mistakes" && !mistakeIds.has(entry.word.id)) return false;
      if (nextSelectedUnitIds.size > 0 && !nextSelectedUnitIds.has(entry.unit.id)) return false;
      return true;
    });
    const nextEntries = selectEntries(nextFilteredEntries, nextShuffle, nextSessionSize);
    if (sessionId) finishPracticeRound(sessionId);
    setSessionId(crypto.randomUUID());
    setSessionEntries(nextEntries);
    setCurrentIdx(0);
    resetQuestionState();
    setStreak(0);
  }

  const isComplete = sessionEntries.length > 0 && currentIdx >= sessionEntries.length;

  function finalizeSession() {
    if (sessionId) finishPracticeRound(sessionId);
  }

  useEffect(() => {
    if (isComplete && sessionId) finishPracticeRound(sessionId);
  }, [isComplete, sessionId]);

  function openBook(book: InteractiveWordBook) {
    const emptySelection = new Set<string>();
    setActiveBook(book);
    setSelectedUnitIds(emptySelection);
    setSearch("");
    startSession({ book, selectedUnitIds: emptySelection });
  }

  function backToBooks() {
    finalizeSession();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setActiveBook(null);
    setSessionId(null);
    setSessionEntries([]);
    setCurrentIdx(0);
    resetQuestionState();
  }

  function exitPractice() {
    finalizeSession();
    resetQuestionState();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    onFinish();
  }

  function prepareForHome() {
    finalizeSession();
    resetQuestionState();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  function toggleMode(nextMode: PracticeMode) {
    if (nextMode === mode) return;
    finalizeSession();
    setMode(nextMode);
    startSession();
  }

  function chooseScope(nextScope: PracticeScope) {
    finalizeSession();
    setScope(nextScope);
    startSession({ scope: nextScope });
  }

  function toggleUnit(unitId: string) {
    finalizeSession();
    const nextIds = new Set(selectedUnitIds);
    if (nextIds.has(unitId)) nextIds.delete(unitId);
    else nextIds.add(unitId);
    setSelectedUnitIds(nextIds);
    startSession({ selectedUnitIds: nextIds });
  }

  function setAllUnits() {
    if (!activeBook) return;
    finalizeSession();
    const nextIds = new Set(activeBook.units.map((unit) => unit.id));
    setSelectedUnitIds(nextIds);
    startSession({ selectedUnitIds: nextIds });
  }

  function clearUnits() {
    finalizeSession();
    const nextIds = new Set<string>();
    setSelectedUnitIds(nextIds);
    startSession({ selectedUnitIds: nextIds });
  }

  function chooseSessionSize(nextSessionSize: SessionSize) {
    if (sessionSize === nextSessionSize) return;
    finalizeSession();
    setSessionSize(nextSessionSize);
    startSession({ sessionSize: nextSessionSize });
  }

  function speakWord(entry = current) {
    if (!entry || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const utterance = new SpeechSynthesisUtterance(entry.word.word);
    const voice = getEnglishVoice();
    utterance.lang = "en-US";
    utterance.rate = 0.86;
    if (voice) utterance.voice = voice;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }

  async function submitAnswer(optionId = draftSelectedId) {
    if (!current || answered || !locked.ready || locked.busy || submitting.current || !optionId) return;
    const selected = currentOptions.find(entry => entry.word.id === optionId);
    if (!selected) return;
    const version = questionVersion.current;
    submitting.current = true;
    setSelectedId(optionId);
    setSaveError("");
    setPendingSaves(1);
    try {
      const record = await locked.submit(`${mode}:${current.word.id}`, answerText(selected, mode));
      if (questionVersion.current !== version) return;
      setStreak(value => record.feedback.correct === true ? value + 1 : 0);
      // Only this submission's server-confirmed result can schedule a transition.
      // Restored records stay visible, and review scheduling cannot delay feedback.
      if (record.feedback.correct === true) setAdvanceQuestionId(`${mode}:${current.word.id}`);
      void onReview(current.word.id, record.feedback.correct === true ? 2 : 0).catch(() => {
        if (questionVersion.current === version) setSaveError("答案已锁定；复习日程暂未更新。");
      });
    } catch {
      if (questionVersion.current === version) setSaveError("提交未确认，请重试。");
    } finally {
      if (questionVersion.current === version) {
        submitting.current = false;
        setPendingSaves(0);
      }
    }
  }

  function handleNext() {
    if (!current) {
      startSession();
      return;
    }
    if (!answered) {
      void submitAnswer();
      return;
    }
    goToNextQuestion();
  }

  useEffect(() => {
    return () => {
      questionVersion.current += 1;
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  if (!activeBook) {
    return <main className={styles.overlay}>
      <div className={styles.narrow}>
        <button className={styles.link} onClick={exitPractice}><Icon name="back" />返回单词学习</button>
        <header className={styles.pickHeading}>
          <h1>选择词书</h1>
          <span>{subjectName} · 背单词</span>
        </header>
        <div className={styles.books}>
          {bookStats.map(({ book, entries, due, mastered, mistakes }, index) => {
            const custom = book.units.some(unit => unit.custom);
            const enough = entries.length > 1;
            return <button key={book.groupName} onClick={() => openBook(book)}
              disabled={!enough} className={styles.book}>
              <span className={styles.cover}><VocabularyCover index={index} custom={custom} /></span>
              <span className={styles.bookInfo}>
                <strong>{book.groupName}</strong>
                <span className={styles.track}>
                  <span style={{ width: `${entries.length ? mastered / entries.length * 100 : 0}%` }} />
                </span>
                <span className={styles.bookCounts}>
                  <span>已掌握 {mastered} / {entries.length}</span>
                  <span>待复习 {due}</span><span>错题 {mistakes}</span>
                </span>
              </span>
              <span className={styles.start}>
                {enough ? <><span>开始练习</span><Icon name="next" /></> : "至少需要两个单词"}
              </span>
            </button>;
          })}
          {!bookStats.length && <p className={styles.hint}>还没有词书，先去添加单词吧。</p>}
        </div>
      </div>
    </main>;
  }

  const selectedLabel = selectedSentenceLabel(selectedUnitIds, activeBook);
  const sortedUnits = [...activeBook.units].sort(sortUnits);

  if (sessionEntries.length === 0) {
    return <main className={`${styles.overlay} ${styles.centered}`}>
      <section className={styles.empty}>
        <Icon name="book" size={42} />
        <h1>当前范围没有可练单词</h1>
        <p>{scope === "mistakes" ? "这个范围还没有错题。" : "试试这本书里的其他单词。"}</p>
        <div className={styles.row}>
          <button onClick={backToBooks} className={styles.secondary}>返回词书</button>
          <button className={styles.primary} onClick={() => {
            if (scope !== "all") chooseScope("all");
            else clearUnits();
          }}>练全部词</button>
        </div>
      </section>
    </main>;
  }

  if (isComplete) {
    const wrongAnswers = answers.filter(answer => !answer.correct);
    return <main className={styles.overlay}>
      <div className={styles.narrow}>
        <button className={styles.link} onClick={backToBooks}><Icon name="back" />返回词书</button>
        <section className={styles.results}>
          <Medal />
          <p>{activeBook.groupName}</p>
          <h1>本场正确率 <strong>{currentAccuracy}%</strong></h1>
          <p>答对 {correctCount} 题，答错 {wrongCount} 题。{answers.length < sessionEntries.length && `还有 ${sessionEntries.length - answers.length} 题未答。`}</p>
          <div className={styles.row}>
            <button className={styles.secondary} onClick={exitPractice}>返回单词学习</button>
            <button className={styles.primary} onClick={() => startSession()}><Icon name="retry" />再练一轮</button>
          </div>
        </section>
        {wrongAnswers.length > 0 && <section className={styles.mistakes}>
          <h2>错题回看 <small>{wrongAnswers.length}</small></h2>
          {wrongAnswers.map(({ entry, selectedText, answerText }) => (
            <article key={entry.word.id}>
              <div className={styles.row}>
                <strong lang="en">{entry.word.word}</strong>
                {entry.word.phonetic && <span>{entry.word.phonetic}</span>}
                <button className={styles.sound} title="播放发音" aria-label={`播放 ${entry.word.word} 发音`} onClick={() => speakWord(entry)}>
                  <Icon name="speaker" />
                </button>
              </div>
              <p><Icon name="cross" /><span>你选了 {selectedText}</span></p>
              <p><Icon name="check" /><span>正确答案是 {answerText}</span></p>
            </article>
          ))}
        </section>}
        <div className={styles.archive}><PracticeHistory history={history} limit={4} /></div>
      </div>
    </main>;
  }

  const correct = currentRecord?.feedback.correct === true;
  const last = currentIdx + 1 >= sessionEntries.length;
  return (
    <div className={styles.overlay} ref={workspace}>
      <div className={styles.workspace}>
        <header className={styles.header}>
          <div className={styles.bookNav}>
            <Link className={styles.link} href="/" onClick={prepareForHome} aria-label="返回主页" title="返回主页">
              <Icon name="back" /><span>主页</span>
            </Link>
            <h1><span className="sr-only">英语单词互动练习 · </span>{activeBook.groupName}</h1>
            <button onClick={backToBooks} className={styles.secondary}><Icon name="switch" size={16} />词书选择</button>
          </div>
          <div className={styles.stats} aria-label="本轮成绩">
            <div><span>{answers.length}/{sessionEntries.length}</span><small>本场</small></div>
            <div><span>{currentAccuracy}%</span><small>正确率</small></div>
            <div><span>{streak}</span><small>连对</small></div>
            <button className={styles.quickSettings} aria-label="前往练习设置"
              onClick={() => settings.current?.scrollIntoView({ block: "start" })}><Icon name="settings" size={20} /></button>
          </div>
        </header>

        <main className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section className={styles.panel} aria-label="选择正确答案">
            <div className={styles.questionBar}>
              <p>第 {currentIdx + 1}/{sessionEntries.length} 题</p>
              <div className={styles.mode} role="group" aria-label="练习方向">
                {(["en-zh", "zh-en"] as const).map(value => (
                  <button key={value} aria-pressed={mode === value} onClick={() => toggleMode(value)}>{modeLabel(value)}</button>
                ))}
              </div>
            </div>
            <div className={styles.track} role="progressbar" aria-label="本场已答题数"
              aria-valuenow={answers.length} aria-valuemin={0} aria-valuemax={sessionEntries.length}>
              <span style={{ width: `${progress}%` }} />
            </div>
            <div className={styles.prompt} aria-live="polite" aria-atomic="true">
              <div className={styles.row}>
                <h2 lang={mode === "en-zh" ? "en" : "zh"}>{questionText(current, mode)}</h2>
                {mode === "en-zh" && (
                  <button className={styles.sound} onClick={() => speakWord(current)} title="播放发音" aria-label="播放发音">
                    <Icon name="speaker" size={22} />
                  </button>
                )}
              </div>
              {mode === "en-zh" && current.word.phonetic && <p>{current.word.phonetic}</p>}
            </div>
            <div className={styles.options} role="group" aria-label={mode === "en-zh" ? "选出中文意思" : "选出英文单词"}>
              {currentOptions.map((option, index) => {
                const isCorrect = currentRecord?.feedback.answer === answerText(option, mode);
                const selected = option.word.id === selectedId;
                const state = isCorrect ? "correct" : selected ? answered ? "wrong" : "pending" : undefined;
                const border = state === "correct" ? "border-emerald-600" : state === "wrong" ? "border-rose-500" : "border-[#d6e5df]";
                return <button
                  key={`${option.word.id}-${index}`}
                  onClick={() => void submitAnswer(option.word.id)}
                  disabled={answered || !locked.ready || locked.busy || pendingSaves > 0}
                  className={`min-h-[104px] border ${styles.option} ${border}`}
                  aria-pressed={selected}
                  data-result={state}
                >
                  <span className={styles.letter}>{String.fromCharCode(65 + index)}</span>
                  {mode === "en-zh" ? (
                    <span>{cleanMeaning(option.word.meaning)}</span>
                  ) : (
                    <span lang="en">{option.word.word}{option.word.phonetic && <small>{option.word.phonetic}</small>}</span>
                  )}
                  {state === "correct" && <Icon name="check" size={22} />}
                  {state === "wrong" && <Icon name="cross" size={22} />}
                </button>;
              })}
            </div>
            <div role="status" aria-live="polite" className={styles.feedback} data-result={answered ? correct ? "correct" : "wrong" : undefined}>
              {answered ? <>
                <strong><Icon name={correct ? "check" : "cross"} size={20} />{correct ? "答对了" : "答错了"}</strong>
                <span className={selectedId ? "sr-only" : undefined}>你选了 {String(currentRecord.response)}</span>
                {!correct && <span>正确答案：{currentRecord.feedback.answer}</span>}
                {autoNext && advanceQuestionId && correct && <span>即将进入{last ? "成绩页" : "下一题"}…</span>}
              </> : !locked.ready ? !locked.error && "正在准备本轮练习…" : pendingSaves > 0 ? "正在判题…" : !saveError && "点击选项即可提交"}
              {saveError && <p>{saveError}</p>}
              {locked.error && <p>{locked.error}</p>}
            </div>
            <div className={styles.actions}>
              <button type="button" disabled={!answers.length || locked.busy || pendingSaves > 0}
                onClick={() => { resetQuestionState(); setCurrentIdx(sessionEntries.length); }} className={styles.link}>结束本轮</button>
              <button onClick={goToNextQuestion} disabled={locked.busy || pendingSaves > 0} className={styles.secondary}>跳过</button>
              <button onClick={handleNext}
                disabled={!locked.ready || locked.busy || pendingSaves > 0 || (!answered && !draftSelectedId)}
                className={styles.primary}>
                {pendingSaves > 0 ? "判题中…" : !answered && draftSelectedId ? "重试提交" : last ? "查看成绩" : "下一题"}
                <Icon name="next" size={16} />
              </button>
            </div>
            <details className={styles.disclosure}>
              <summary><Icon name="book" />来源句子<small>{current.sentenceLabel}</small><Icon name="down" /></summary>
              {answered && current.sentenceText ? (
                <div className={styles.source}>
                  <p lang="en">{current.sentenceText.english}</p>
                  {current.sentenceText.chinese && <p>{current.sentenceText.chinese}</p>}
                </div>
              ) : <p className={styles.hint}>{current.sourceLabel}</p>}
            </details>
          </section>

          <aside className={styles.settings} aria-label="练习设置" ref={settings}>
            <div className={styles.settingsHeader}>
              <h2><Icon name="settings" size={21} />练习设置</h2>
              <button className={styles.link} onClick={showQuestion}><Icon name="back" />返回题目</button>
            </div>
            <p className={styles.hint}>更改范围、方向或出题顺序会开启新一轮。</p>
            <label className={styles.scope}>
              词表类型
              <select value={scope} onChange={event => chooseScope(event.target.value as PracticeScope)}>
                {(["all", "due", "mistakes"] as const).map(value => <option key={value} value={value}>{scopeLabel(value)}</option>)}
              </select>
            </label>
            <details className={styles.disclosure}>
              <summary>选择句子<small>{selectedLabel}</small><Icon name="down" /></summary>
              <div className={styles.row}>
                <button onClick={setAllUnits} className={styles.link}>选中全部</button>
                <button onClick={clearUnits} className={styles.link}>清空选择</button>
              </div>
              <div className={styles.units}>
                {sortedUnits.map((unit, index) => (
                  <button key={unit.id} onClick={() => toggleUnit(unit.id)} aria-pressed={selectedUnitIds.has(unit.id)} title={unit.name}>
                    {String(index + 1).padStart(2, "0")}
                  </button>
                ))}
              </div>
            </details>
            <div className={styles.count}>
              <h3>测试数量 <small>{filteredActiveEntries.length} 个可练</small></h3>
              <div className={styles.sizes}>
                {[...SESSION_SIZE_OPTIONS, "all" as const].map(size => (
                  <button key={size} onClick={() => chooseSessionSize(size)} aria-pressed={sessionSize === size}>
                    {size === "all" ? "全部词" : `${size} 词`}
                  </button>
                ))}
              </div>
            </div>
            <label className={styles.toggle}>
              随机出题
              <input type="checkbox" checked={shuffle} onChange={event => {
                finalizeSession();
                const nextShuffle = event.target.checked;
                setShuffle(nextShuffle);
                startSession({ shuffle: nextShuffle });
              }} />
            </label>
            <label className={styles.toggle}>
              答对后自动下一题
              <input type="checkbox" checked={autoNext} onChange={event => {
                const enabled = event.target.checked;
                setAutoNext(enabled);
                try { window.localStorage.setItem(AUTO_NEXT_KEY, enabled ? "1" : "0"); } catch { /* Keep the in-memory preference when storage is unavailable. */ }
              }} />
            </label>
            <button onClick={() => { startSession(); showQuestion(); }} className={styles.secondary}><Icon name="retry" size={17} />调整练习范围</button>
            <details className={styles.disclosure}>
              <summary><Icon name="search" />查词<small>本场 {visibleWords.length} 个词</small><Icon name="down" /></summary>
              <input type="search" aria-label="查词" value={search} onChange={event => setSearch(event.target.value)} placeholder="输入英文或中文" />
              <div className={styles.lookup}>
                {visibleWords.slice(0, 50).map(entry => (
                  <button key={entry.word.id} aria-current={entry.word.id === current.word.id ? "true" : undefined}
                    onClick={() => {
                      const index = sessionEntries.findIndex(item => item.word.id === entry.word.id);
                      if (index >= 0) {
                        resetQuestionState();
                        setCurrentIdx(index);
                        showQuestion();
                      }
                    }}>
                    <strong lang="en">{entry.word.word}</strong>
                    {locked.records[`${mode}:${entry.word.id}`] && <span>{cleanMeaning(entry.word.meaning)}</span>}
                  </button>
                ))}
                {visibleWords.length === 0 && <p className={styles.hint}>本轮没有找到这个词。</p>}
                {visibleWords.length > 50 && <p className={styles.hint}>仅显示前 50 个词，可以输入关键词查找。</p>}
              </div>
            </details>
            <PracticeHistory history={history} limit={5} />
          </aside>
        </main>
      </div>
    </div>
  );
}
