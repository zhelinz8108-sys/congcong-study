import { useRef, useState, type Dispatch, type SetStateAction } from "react";
import type { Material, Unit } from "@/lib/types";
import { removeItem, uploadMaterial } from "./library-data";
import { SubjectRequestError } from "./subject-data";
import { UnitWords } from "./unit-words";
import type { useWordPlayback } from "./use-word-playback";

const FILE_TYPES: Record<string, { label: string; badge: string }> = {
  video: { label: "视频", badge: "badge-video" },
  image: { label: "图片", badge: "badge-image" },
  pdf: { label: "PDF", badge: "badge-pdf" },
  audio: { label: "音频", badge: "badge-audio" },
};

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type Props = {
  unit: Unit;
  setUnits: Dispatch<SetStateAction<Unit[]>>;
  playback: ReturnType<typeof useWordPlayback>;
};

export function UnitCard({ unit, setUnits, playback }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"upload" | "delete" | null>(null);
  const [error, setError] = useState("");
  const materials = unit.materials ?? [];
  const audioSrc = materials.find(item => item.file_type === "audio")?.file_path;

  function updateMaterials(update: (items: Material[]) => Material[]) {
    setUnits(previous => previous.map(item => item.id === unit.id
      ? { ...item, materials: update(item.materials ?? []) } : item));
  }

  async function upload(files: File[]) {
    if (!files.length || busy) return;
    setBusy("upload");
    setError("");
    let completed = 0;
    try {
      // Append each confirmed item independently. A later failure must not hide
      // already saved materials or cause them to be uploaded on the next retry.
      for (const file of files) {
        const material = await uploadMaterial(unit.id, file);
        updateMaterials(items => [...items, material]);
        completed++;
      }
    } catch (cause) {
      const reason = cause instanceof SubjectRequestError ? cause.message : "上传未完成，请重试。";
      setError(`已保存 ${completed}/${files.length} 个文件。${files[completed].name} ${reason}`);
    } finally {
      setBusy(null);
    }
  }

  async function remove(material?: Material) {
    if (busy || !confirm(material ? "确定删除？" : "删除该单元及所有资料？")) return;
    setBusy("delete");
    setError("");
    try {
      if (material) {
        await removeItem("materials", material.id);
        updateMaterials(items => items.filter(item => item.id !== material.id));
      } else {
        await removeItem("units", unit.id);
        setUnits(previous => previous.filter(item => item.id !== unit.id));
      }
    } catch (cause) {
      setError(cause instanceof SubjectRequestError ? cause.message : "删除失败，请刷新后检查。");
    } finally {
      setBusy(null);
    }
  }

  return <div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
    <div className="flex items-center justify-between px-4 py-3 border-b border-stone-100">
      <div className="flex items-center gap-2">
        <span className="text-lg font-semibold">{unit.name}</span>
        <span className="text-xs text-stone-400">{materials.length} 个</span>
      </div>
      <div className="flex items-center gap-2">
        <button disabled={!!busy} onClick={() => input.current?.click()} className="text-sm px-3 py-1 rounded-lg text-stone-500 hover:text-stone-700 hover:bg-stone-100">上传</button>
        <button disabled={!!busy} aria-label={`删除单元 ${unit.name}`} onClick={() => remove()} className="text-sm text-stone-300 hover:text-red-400 px-1">×</button>
      </div>
      <input type="file" multiple accept="image/*,video/*,audio/*,.pdf" className="hidden" ref={input}
        onChange={event => {
          upload(Array.from(event.target.files ?? []));
          event.target.value = "";
        }}
      />
    </div>
    <div className="p-3" onDragOver={event => event.preventDefault()} onDrop={event => {
      event.preventDefault();
      upload(Array.from(event.dataTransfer.files));
    }}>
      {busy === "upload" && <p role="status" className="text-sm text-stone-400 text-center py-2">上传中…</p>}
      {error && <p role="alert" className="text-sm text-red-600 py-2">{error}</p>}
      {materials.length ? <div className="space-y-2">
        {materials.map(material => {
          const meta = FILE_TYPES[material.file_type];
          const audio = material.file_type === "audio" && material.file_path;
          return <div key={material.id} className="group">
            <div className={audio ? "flex items-center gap-2 mb-1" : "flex items-center gap-3 p-2 rounded-lg hover:bg-stone-50"}>
              {!audio && <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-white text-xs font-bold shrink-0 ${meta?.badge ?? "bg-stone-400"}`}>
                {meta?.label ?? "文件"}
              </div>}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{material.name}</p>
                {!audio && <p className="text-xs text-stone-400">{formatSize(material.file_size)}</p>}
              </div>
              {!audio && material.file_path && (
                <a href={material.file_path} target="_blank" rel="noopener noreferrer" className="text-xs text-stone-400 hover:text-stone-600 px-2 py-1">打开</a>
              )}
              <button disabled={!!busy} aria-label={`删除资料 ${material.name}`} onClick={() => remove(material)}
                className="text-xs text-stone-400 hover:text-red-400 md:opacity-0 group-hover:opacity-100 focus:opacity-100 px-2 py-1"
              >{audio ? "×" : "删除"}</button>
            </div>
            {audio && <audio controls preload="none" className="w-full h-8 rounded-lg" src={audio} />}
          </div>;
        })}
      </div> : (
        <button disabled={!!busy} className="w-full text-sm text-stone-300 text-center py-4 border-2 border-dashed border-stone-200 rounded-lg cursor-pointer hover:border-stone-300"
          onClick={() => input.current?.click()}>拖拽或点击上传资料</button>
      )}
    </div>
    {!!unit.words?.length && <UnitWords unitId={unit.id} words={unit.words} playback={playback} audioSrc={audioSrc} />}
  </div>;
}
