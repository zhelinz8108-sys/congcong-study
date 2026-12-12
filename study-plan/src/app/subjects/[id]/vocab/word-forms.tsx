import { useEffect, useId, useMemo, useRef, useState } from "react";
import s from "./word-forms.module.css";
import type { Unit, Word } from "@/lib/types";
import { groupWordBooks, parsePreview, type ImportWord } from "./vocabulary";

type WordFields = Pick<Word, "word" | "phonetic" | "meaning" | "example">;

export function AddWordForm({ subjectId, units, onAdded, onCancel }: {
  subjectId: string;
  units: Unit[];
  onAdded: () => void;
  onCancel: () => void;
}) {
  return <WordForm subjectId={subjectId} units={units} onSave={onAdded} onCancel={onCancel} />;
}

export function EditWordForm({ initial, onSave, onCancel }: {
  initial: Word;
  onSave: (fields: WordFields) => void;
  onCancel: () => void;
}) {
  return <WordForm initial={initial} subjectId={initial.subject_id} units={[]} onSave={onSave} onCancel={onCancel} />;
}

function WordForm({ subjectId, units, initial, onSave, onCancel }: {
  subjectId: string;
  units: Unit[];
  initial?: Word;
  onSave: (fields: WordFields) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const [word, setWord] = useState(initial?.word ?? "");
  const [phonetic, setPhonetic] = useState(initial?.phonetic ?? "");
  const [meaning, setMeaning] = useState(initial?.meaning ?? "");
  const [example, setExample] = useState(initial?.example ?? "");
  const books = useMemo(() => groupWordBooks(units), [units]);
  const [bookName, setBookName] = useState("");
  const selectedBook = books.find(book => book.groupName === bookName);
  const [unitId, setUnitId] = useState("");
  const [saving, setSaving] = useState(false);
  const [fetchingPhonetic, setFetchingPhonetic] = useState(false);

  const [error, setError] = useState(false);
  const lookup = useRef<AbortController | null>(null);
  useEffect(() => () => lookup.current?.abort(), []);

  const cancelLookup = () => {
    lookup.current?.abort();
    setFetchingPhonetic(false);
  };

  const fetchPhonetic = async () => {
    if (!word.trim() || phonetic.trim()) return;
    cancelLookup();
    const controller = new AbortController();
    lookup.current = controller;
    setFetchingPhonetic(true);
    try {
      const res = await fetch(
        `/api/words/phonetic?word=${encodeURIComponent(word.trim())}`,
        { signal: controller.signal }
      );
      if (res.ok) {
        const data = await res.json();
        if (!controller.signal.aborted && data.phonetic) setPhonetic(data.phonetic);
      }
    } catch {
      // Phonetic lookup is optional. The field is still editable offline.
    } finally {
      if (!controller.signal.aborted) setFetchingPhonetic(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !word.trim() || !meaning.trim() || (bookName && !unitId)) return;
    cancelLookup();
    setError(false);
    setSaving(true);
    try {
      const fields: WordFields = {
        word: word.trim(),
        phonetic: phonetic.trim(),
        meaning: meaning.trim(),
        example: example.trim(),
      };
      const res = await fetch(initial ? `/api/words/${encodeURIComponent(initial.id)}` : "/api/words", {
        method: initial ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(initial ? fields : { ...fields, subject_id: subjectId, unit_id: unitId || null }),
      });
      if (!res.ok) throw new Error();
      onSave(fields);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  };

  return <form onSubmit={handleSubmit} className={s.panel} aria-labelledby={id}>
    <div className={s.top}>
      <h3 id={id}>{initial ? "编辑单词" : "添加单词"}</h3>
      <button type="button" onClick={onCancel} disabled={saving} aria-label={initial ? "关闭编辑" : "关闭添加"}>
        <CloseIcon />
      </button>
    </div>
    {error && <p role="alert">保存失败，请重试。</p>}
    <label>
      单词 <span>*</span>
      <input type="text" value={word} placeholder="apple" autoCapitalize="none" required
        onChange={event => { cancelLookup(); setWord(event.target.value); setPhonetic(""); }}
        onBlur={fetchPhonetic} />
    </label>
    <label>
      中文释义 <span>*</span>
      <input type="text" value={meaning} onChange={event => setMeaning(event.target.value)}
        placeholder="苹果" required />
    </label>
    <label>
      音标 {fetchingPhonetic && <small role="status">获取中…</small>}
      <input type="text" value={phonetic} onChange={event => { cancelLookup(); setPhonetic(event.target.value); }}
        placeholder="/ˈæp.əl/" />
    </label>
    <label>
      例句
      <input type="text" value={example} onChange={event => setExample(event.target.value)} placeholder="I eat an apple." />
    </label>
    {books.length > 0 && <label>
      收进哪本词书
      <select value={bookName} onChange={event => { setBookName(event.target.value); setUnitId(""); }}>
        <option value="">自定义单词</option>
        {books.map(book => <option key={book.groupName} value={book.groupName}>{book.groupName}</option>)}
      </select>
    </label>}
    {selectedBook && <label>
      所属句子 <span>*</span>
      <select value={unitId} onChange={event => setUnitId(event.target.value)} required>
        <option value="" disabled>请选择句子</option>
        {selectedBook.units.map(unit => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
      </select>
    </label>}
    <div className={s.actions}>
      <button type="submit" disabled={saving || !word.trim() || !meaning.trim() || (!!bookName && !unitId)}>
        {saving ? "保存中…" : initial ? "保存修改" : "添加"}
      </button>
      <button type="button" disabled={saving} onClick={onCancel}>取消</button>
    </div>
  </form>;
}

function CloseIcon() {
  return <svg width="20" height="20" aria-hidden="true" viewBox="0 0 20 20">
    <path d="M5 5l10 10M15 5 5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>;
}

const PAGE_SIZE = 50;

export function ImportForm({
  subjectId,
  onImported,
  onCancel,
}: {
  subjectId: string;
  onImported: () => void;
  onCancel: () => void;
}) {
  const [preview, setPreview] = useState<ImportWord[] | null>(null);
  const [offset, setOffset] = useState(0);
  const [filename, setFilename] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState("");
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  async function submit(file?: File) {
    if (pending.current || (!file && !preview)) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError("");
    setResult("");
    const form = new FormData();
    form.set("subject_id", subjectId);
    if (file) {
      setPreview(null);
      setFilename(file.name);
      setOffset(0);
      form.set("file", file);
      form.set("mode", "preview");
    } else {
      form.set("words", JSON.stringify(preview));
      form.set("mode", "import");
    }
    try {
      const response = await fetch("/api/words/import", {
        method: "POST",
        body: form,
        signal: controller.signal,
      });
      const data = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok) throw new Error(data.error || "操作失败，请重试。");
      if (file) {
        setPreview(parsePreview(data));
      } else {
        if (!Number.isInteger(data.imported)) throw new Error("未收到导入结果，请刷新查看。");
        setPreview(null);
        setResult(`已导入 ${data.imported} 个单词`);
        onImported();
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err instanceof Error && !(err instanceof SyntaxError || err instanceof TypeError)
          ? err.message : "操作失败，请重试。");
      }
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return <div className={s.panel}>
    <div className={s.top}>
      <h3>导入单词</h3>
      <button type="button" onClick={onCancel} disabled={busy && !!preview} aria-label="关闭导入">
        <CloseIcon />
      </button>
    </div>
    <p>选择词表，确认后加入“自定义单词”。</p>
    <label className={s.file}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path d="M12 15V3m-5 5 5-5 5 5M4 14v4a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-4"
          stroke="currentColor" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {preview ? "重新选择文件" : "选择单词文件"}
      <input aria-label="选择单词文件" type="file" accept=".csv,.txt,.tsv,.pdf" disabled={busy}
        onChange={event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) void submit(file);
        }} />
    </label>
    <details>
      <summary>支持的格式和示例</summary>
      <p>可选 CSV、TXT、TSV 或 PDF，每次最多 9 MB、10,000 个单词。</p>
      <p>每行一个单词，用逗号或制表符隔开单词和释义。</p>
      <pre>apple,苹果{"\n"}book,书</pre>
    </details>
    {error && <p role="alert">{error}</p>}
    {result && <p role="status">{result}</p>}
    {busy && !preview && <p role="status">解析中…</p>}
    {preview && <>
      <h4>预览共 {preview.length} 个单词 <small>（{filename}）</small></h4>
      <div key={offset} className={s.table}>
        <table aria-label="待导入单词">
          <thead><tr><th>#</th><th>单词</th><th>释义</th></tr></thead>
          <tbody>
            {preview.slice(offset, offset + PAGE_SIZE).map((w, i) => <tr key={i}>
              <td>{i + offset + 1}</td><td>{w.word} {w.phonetic}</td><td>{w.meaning}</td>
            </tr>)}
          </tbody>
        </table>
      </div>
      {preview.length > PAGE_SIZE && <div className={s.pages}>
        <button type="button" disabled={!offset} onClick={() => setOffset(offset - PAGE_SIZE)}>上一页</button>
        <span>{offset + 1} – {Math.min(offset + PAGE_SIZE, preview.length)}</span>
        <button type="button" disabled={offset + PAGE_SIZE >= preview.length} onClick={() => setOffset(offset + PAGE_SIZE)}>下一页</button>
      </div>}
      <div className={s.actions}>
        <button type="button" onClick={() => submit()} disabled={busy}>
          {busy ? "导入中…" : `确认导入 ${preview.length} 个单词`}
        </button>
        <button type="button" disabled={busy} onClick={() => { setPreview(null); setError(""); }}>取消</button>
      </div>
    </>}
  </div>;
}
