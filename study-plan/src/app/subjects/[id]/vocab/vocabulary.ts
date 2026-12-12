import { gradedWordbookRank } from "@/lib/graded-wordbooks";
import type { Subject, Unit, Word } from "@/lib/types";

export interface VocabularySummary extends Subject {
  units: Unit[];
  unassignedCount?: number;
  dueCount: number;
  masteredCount: number;
  totalWords: number;
}

export type VocabularyUnit = Unit & { custom?: true };

export interface WordBook {
  groupName: string;
  units: VocabularyUnit[];
  totalWords: number;
}

export function groupWordBooks(units: Unit[], summary?: VocabularySummary): WordBook[] {
  const groups = new Map<string, WordBook>();
  for (const unit of units) {
    const groupName = unit.group_name || "未分组";
    let book = groups.get(groupName);
    if (!book) {
      book = { groupName, units: [], totalWords: 0 };
      groups.set(groupName, book);
    }
    book.units.push(unit);
    book.totalWords += unit.word_count ?? 0;
  }
  const books = Array.from(groups.values());
  for (const book of books) book.units.sort((a, b) => a.sort_order - b.sort_order);
  books.sort((a, b) => gradedWordbookRank(a.groupName) - gradedWordbookRank(b.groupName));
  if (!summary) return books;

  // Old summary responses omit unassignedCount but still include these words in the total.
  const count = summary.unassignedCount ?? summary.totalWords - books.reduce((n, book) => n + book.totalWords, 0);
  if (count > 0) {
    let id = "@unassigned";
    let name = "自定义单词";
    while (units.some(unit => unit.id === id)) id += "_";
    while (groups.has(name)) name += "（未分组）";
    const virtualUnit: VocabularyUnit = {
      id, custom: true, name, group_name: name, word_count: count,
      subject_id: summary.id, created_at: summary.created_at, sort_order: 0,
    };
    books.push({ groupName: name, units: [virtualUnit], totalWords: count });
  }
  return books;
}

// The practice component indexes words by unit. Only its in-memory view gets
// the synthetic id. Review, editing, and persistence always use the real row.
export function practiceWords(words: Word[], books: WordBook[]): Word[] {
  const custom = books.find(book => book.units[0]?.custom)?.units[0];
  if (!custom) return words;
  return words.map(word => word.unit_id === null ? { ...word, unit_id: custom.id } : word);
}

export type ImportWord = { word: string; meaning: string; phonetic?: string };

export function parsePreview(data: { preview?: ImportWord[]; words?: ImportWord[]; parsed?: number }) {
  const words = data.preview ?? data.words;
  if (!Array.isArray(words) || !words.length) throw new Error("没有识别到单词，请检查文件格式。");
  if (data.parsed != null && data.parsed !== words.length) {
    throw new Error("预览内容不完整，请重新上传或拆分文件。");
  }
  return words;
}
