import "server-only";
import { MAX_WORD_ROWS, wordKey } from "@/server/word-import";

type Entry = { word: string; meaning: string; phonetic: string };
const chinese = /[\u4e00-\u9fff]/;

// Read one record at a time. Quoted fields may contain separators, escaped
// double quotes and line breaks. Never emit a partial, unterminated record.
function* tableRows(text: string, separator: string) {
  let cells: string[] = [];
  let field = "";
  let quoted = false;
  let start = 0;
  for (let i = 0; i <= text.length; i++) {
    const char = text[i];
    const tooLong = i - start > 2048;
    if (char === '"' && (quoted || !field.trim())) {
      if (quoted && text[i + 1] === '"') {
        if (!tooLong) field += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (!quoted && (char === separator || char === "\r" || char === "\n" || i === text.length)) {
      if (!tooLong) cells.push(field.trim());
      field = "";
      if (char !== separator) {
        if (!tooLong && cells.some(Boolean)) yield cells;
        cells = [];
        start = i + 1;
      }
    } else if (!tooLong && i < text.length) {
      field += char;
    }
  }
}

function* parseTable(text: string, separator: string): Generator<Entry> {
  let columns: { word: number; meaning: number; phonetic: number } | undefined;
  for (const cells of tableRows(text, separator)) {
    if (!columns) {
      const word = cells.findIndex(cell => /^(word|english|单词|英文|英语|英文单词|词汇)$/i.test(cell));
      const meaning = cells.findIndex(cell => /^(meaning|definition|chinese|translation|中文|中文释义|中文意思|释义|意思|翻译)$/i.test(cell));
      if (word >= 0 && meaning >= 0) {
        const phonetic = cells.findIndex(cell => /^(音标|phonetics?|ipa|pronunciation)$/i.test(cell));
        columns = { word, meaning, phonetic };
        continue;
      }
    }
    if (columns) {
      yield {
        word: cells[columns.word] ?? "",
        meaning: cells[columns.meaning] ?? "",
        phonetic: cells[columns.phonetic] ?? "",
      };
    } else if (cells.length === 1) {
      const entry = parseLine(cells[0]);
      if (entry) yield entry;
    } else {
      // Headerless exports use both word,meaning,phonetic and word,phonetic,meaning.
      const phoneticFirst = cells.length >= 3 && !chinese.test(cells[1]) && chinese.test(cells[2]);
      yield { word: cells[0], meaning: cells[phoneticFirst ? 2 : 1], phonetic: cells[phoneticFirst ? 1 : 2] ?? "" };
    }
  }
}

function parseLine(raw: string): Entry | null {
  if (raw.length > 300) return null;
  const line = raw.trim().replace(/^\d+[.、)）\s]+/, "");
  if (/^(?:unit|chapter|lesson|page|sentence)\s*\d+\b|^(?:preface|instructions?|ISBN)\b/i.test(line)) return null;
  const split = line.search(chinese);
  if (split <= 0) return null;
  const left = line.slice(0, split).replace(/[\s,，;；:：—–-]+$/, "");
  const sound = left.match(/\[([^\]]+)\]|\/([^/]+)\//);
  const word = left.replace(/\[.*?\]|\(.*?\)|\/.*?\//g, "").trim().replace(/\*$/, "");
  const meaning = line.slice(split).replace(/^(?:名|动|形|副|介|代|连|冠|限定词|数|叹|感)\s+/, "")
    .split(/[；;]/, 1)[0].replace(/\s*搭配.*/, "").trim();
  return { word, meaning, phonetic: sound ? `/${(sound[1] ?? sound[2]).trim()}/` : "" };
}

function* parseText(text: string) {
  for (const [line] of text.matchAll(/[^\r\n]+/g)) {
    const entry = parseLine(line);
    if (entry) yield entry;
  }
}

export function parseWords(text: string, filename: string): Entry[] {
  const input = text.replace(/^\uFEFF/, "");
  const separator = /\.csv$/i.test(filename) ? "," : /\.tsv$/i.test(filename) ? "\t" : "";
  const entries = separator ? parseTable(input, separator) : parseText(input);
  const results: Entry[] = [];
  const seen = new Set<string>();
  for (const entry of entries) {
    const word = entry.word.replace(/\*$/, "").trim();
    const key = wordKey(word);
    if (key.length > 30 || !/^[a-z][a-z0-9 .'&-]*$/.test(key) || !entry.meaning || seen.has(key)) continue;
    if (!separator && key === "word" && /^(中文释义|中文意思|中文|释义)$/.test(entry.meaning)) continue;
    seen.add(key);
    results.push({ ...entry, word });
    // The route rejects oversize previews instead of silently truncating them.
    if (results.length > MAX_WORD_ROWS) break;
  }
  return results;
}
