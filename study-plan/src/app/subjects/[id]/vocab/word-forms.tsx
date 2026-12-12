import { useEffect, useRef, useState } from "react";
import type { Unit, Word } from "@/lib/types";
import { parsePreview, type ImportWord } from "./vocabulary";

type WordFields = Pick<Word, "word" | "phonetic" | "meaning" | "example">;

export function AddWordForm({ subjectId, units, onAdded }: {
  subjectId: string;
  units: Unit[];
  onAdded: () => void;
}) {
  return <WordForm subjectId={subjectId} units={units} onSave={onAdded} />;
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
  onCancel?: () => void;
}) {
  const [word, setWord] = useState(initial?.word ?? "");
  const [phonetic, setPhonetic] = useState(initial?.phonetic ?? "");
  const [meaning, setMeaning] = useState(initial?.meaning ?? "");
  const [example, setExample] = useState(initial?.example ?? "");
  const [unitId, setUnitId] = useState<string>("");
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
    if (!word.trim() || !meaning.trim()) return;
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

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-[28px] border border-stone-200 bg-white p-5 shadow-[0_18px_45px_rgba(15,23,42,0.06)]"
    >
      <h3 className="font-bold text-gray-900 text-lg">{initial ? "编辑单词" : "添加单词"}</h3>
      {error && <p role="alert" className="text-red-600">保存失败，请重试。</p>}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-sm text-gray-600 mb-1">单词 *</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={word}
              onChange={(e) => { cancelLookup(); setWord(e.target.value); setPhonetic(""); }}
              onBlur={fetchPhonetic}
              placeholder="apple"
              className="flex-1 px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-300 text-sm"
              required
            />
          </div>
        </div>
        <div>
          <label className="block text-sm text-gray-600 mb-1">
            音标{" "}
            {fetchingPhonetic && (
              <span className="text-emerald-500 text-xs">获取中...</span>
            )}
          </label>
          <input
            type="text"
            value={phonetic}
            onChange={(e) => { cancelLookup(); setPhonetic(e.target.value); }}
            placeholder="/ˈæp.əl/"
            className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-300 text-sm"
          />
        </div>
        <div>
          <label className="block text-sm text-gray-600 mb-1">中文释义 *</label>
          <input
            type="text"
            value={meaning}
            onChange={(e) => setMeaning(e.target.value)}
            placeholder="苹果"
            className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-300 text-sm"
            required
          />
        </div>
        <div>
          <label className="block text-sm text-gray-600 mb-1">例句</label>
          <input
            type="text"
            value={example}
            onChange={(e) => setExample(e.target.value)}
            placeholder="I eat an apple."
            className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-300 text-sm"
          />
        </div>
      </div>

      {units.length > 0 && (
        <div>
          <label className="block text-sm text-gray-600 mb-1">所属句子 (可选)</label>
          <select
            value={unitId}
            onChange={(e) => setUnitId(e.target.value)}
            className="w-full px-3 py-2 border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-300 text-sm bg-white"
          >
            <option value="">自定义单词（不关联句子）</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.group_name ? `${u.group_name} - ` : ""}{u.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <button
        type="submit"
        disabled={saving || !word.trim() || !meaning.trim()}
        className="px-5 py-2.5 bg-emerald-500 text-white rounded-xl font-medium hover:bg-emerald-600 transition disabled:opacity-50"
      >
        {saving ? "保存中..." : initial ? "保存修改" : "添加"}
      </button>
      {onCancel && (
        <button type="button" disabled={saving} onClick={onCancel} className="ml-3 text-stone-600">取消</button>
      )}
    </form>
  );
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

  return (
    <div className="space-y-4 rounded-[28px] border border-stone-200 bg-white p-5 shadow-[0_18px_45px_rgba(15,23,42,0.06)]">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-gray-900 text-lg">导入单词</h3>
        <button
          onClick={onCancel}
          disabled={busy && !!preview}
          aria-label="关闭导入"
          className="text-gray-400 hover:text-gray-600"
        >
          ✕
        </button>
      </div>

      <p className="text-sm text-gray-500">
        支持 CSV、TXT、TSV 和 PDF。单词和释义用逗号或制表符分隔。单次最多 9 MB、10,000 个单词。导入后在“自定义单词”中查看。
      </p>
      {error && <p role="alert" className="text-red-600">{error}</p>}
      {result && <p role="status" className="text-emerald-700">{result}</p>}
      <input
        aria-label="选择单词文件"
        type="file"
        accept=".csv,.txt,.tsv,.pdf"
        disabled={busy}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) void submit(file);
        }}
        className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-emerald-50 file:text-emerald-700 file:font-medium hover:file:bg-emerald-100 file:cursor-pointer"
      />

      {busy && !preview && (
        <p className="text-sm text-emerald-600">解析中...</p>
      )}

      {preview && (
        <div>
          <p className="text-sm text-gray-600 mb-2">
            预览共 {preview.length} 个单词 ({filename})
          </p>
          <div key={offset} className="max-h-60 overflow-y-auto border border-gray-100 rounded-lg">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 sticky top-0">
                <tr>
                  <th className="text-left px-3 py-2 text-gray-600">#</th>
                  <th className="text-left px-3 py-2 text-gray-600">单词</th>
                  <th className="text-left px-3 py-2 text-gray-600">释义</th>
                </tr>
              </thead>
              <tbody>
                {preview.slice(offset, offset + PAGE_SIZE).map((w, i) => (
                  <tr key={i} className="border-t border-gray-50">
                    <td className="px-3 py-1.5 text-gray-400">{i + offset + 1}</td>
                    <td className="px-3 py-1.5 font-medium">{w.word} {w.phonetic}</td>
                    <td className="px-3 py-1.5 text-gray-600">{w.meaning}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {preview.length > PAGE_SIZE && (
            <div className="mt-2 flex justify-between text-sm text-emerald-700">
              <button disabled={!offset} onClick={() => setOffset(offset - PAGE_SIZE)} className="disabled:opacity-40">上一页</button>
              <span>{offset + 1} – {Math.min(offset + PAGE_SIZE, preview.length)}</span>
              <button disabled={offset + PAGE_SIZE >= preview.length} onClick={() => setOffset(offset + PAGE_SIZE)} className="disabled:opacity-40">下一页</button>
            </div>
          )}
          <div className="flex gap-2 mt-3">
            <button
              onClick={() => submit()}
              disabled={busy}
              className="px-5 py-2.5 bg-emerald-500 text-white rounded-xl font-medium hover:bg-emerald-600 transition disabled:opacity-50"
            >
              {busy ? "导入中..." : `确认导入 ${preview.length} 个单词`}
            </button>
            <button
              disabled={busy}
              onClick={() => { setPreview(null); setError(""); }}
              className="px-4 py-2.5 bg-gray-100 text-gray-600 rounded-xl font-medium hover:bg-gray-200 transition"
            >
              取消
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
