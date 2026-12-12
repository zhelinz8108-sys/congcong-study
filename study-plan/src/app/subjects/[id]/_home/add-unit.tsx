import { useState } from "react";
import type { Unit } from "@/lib/types";
import { post, SubjectRequestError } from "./subject-data";

type Props = { subjectId: string; onAdded?: (unit: Unit) => void; empty?: boolean; inline?: boolean };

export function AddUnit({ subjectId, onAdded, empty, inline }: Props) {
  const [name, setName] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name?.trim() || saving) return;
    setSaving(true);
    setError("");
    try {
      const unit = await post<Unit>("/api/units", { subject_id: subjectId, name: name.trim() });
      if (!unit?.id) throw new Error();
      onAdded?.(unit);
      setName(null);
    } catch (cause) {
      setError(cause instanceof SubjectRequestError ? cause.message : "添加失败，请重试。");
    } finally {
      setSaving(false);
    }
  }

  if (name === null) return <>
    {empty && <p className="text-stone-400 text-center py-16">点右下角 + 添加第一个单元</p>}
    <div className={inline ? "mt-3 text-center" : "fixed bottom-24 right-8 z-50 flex flex-col gap-3"}>
      <button
        aria-label="添加单元"
        onClick={() => { setError(""); setName(""); }}
        className={inline ? "min-h-11 cursor-pointer text-sm text-stone-500 hover:text-stone-800" : "w-14 h-14 bg-stone-800 text-white rounded-full text-2xl shadow-lg flex items-center justify-center cursor-pointer active:scale-95"}
      >{inline ? "+ 添加单元" : "+"}</button>
    </div>
  </>;

  return <form onSubmit={submit} className="mt-5 bg-white rounded-2xl border border-stone-200 p-4">
    <input
      type="text"
      aria-label="单元名称"
      placeholder="单元名称，如：第一单元"
      value={name}
      disabled={saving}
      onChange={event => setName(event.target.value)}
      className="w-full border-b border-stone-200 pb-2 mb-3 outline-none text-lg"
      autoFocus
    />
    {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    <div className="flex justify-end gap-2">
      <button type="button" disabled={saving} onClick={() => setName(null)} className="text-sm text-stone-400 px-3 py-1">取消</button>
      <button type="submit" disabled={saving || !name.trim()} className="text-sm bg-stone-800 text-white px-4 py-1.5 rounded-lg disabled:opacity-50">添加</button>
    </div>
  </form>;
}
