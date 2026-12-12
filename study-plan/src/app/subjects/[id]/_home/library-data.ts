import type { Material, Unit } from "@/lib/types";
import { post, request, SubjectRequestError } from "./subject-data";

export function groupUnits(units: Unit[]) {
  const sections = new Map<string, Map<string, Unit[]>>();
  for (const unit of units) {
    const name = unit.group_name || "未分组";
    const split = name.indexOf("｜");
    const section = split === -1 ? "" : name.slice(0, split);
    const groups = sections.get(section) ?? new Map<string, Unit[]>();
    const group = groups.get(name) ?? [];
    group.push(unit);
    groups.set(name, group);
    sections.set(section, groups);
  }
  return [...sections].map(([title, groups]) => ({
    title,
    groups: [...groups].map(([name, items]) => ({
      name,
      label: name === "未分组" ? "" : name.slice(name.indexOf("｜") + 1),
      items,
    })),
  }));
}

export async function uploadMaterial(unitId: string, file: File) {
  const body = new FormData();
  body.append("file", file);
  const upload = await request<Pick<Material, "file_path" | "file_type">>("/api/upload", { method: "POST", body });
  if (!upload?.file_path || !upload.file_type) throw new SubjectRequestError("上传失败，请重试。");
  const material = await post<Material>("/api/materials", {
    unit_id: unitId,
    name: file.name.replace(/\.[^/.]+$/, "").trim() || file.name,
    file_path: upload.file_path,
    file_type: upload.file_type,
    file_size: file.size,
  });
  if (!material?.id) throw new SubjectRequestError("保存文件信息失败，请刷新后检查。");
  return material;
}

export async function removeItem(kind: "units" | "materials", id: string) {
  const result = await request<{ deleted: boolean }>(`/api/${kind}/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (result?.deleted !== true) throw new SubjectRequestError("删除失败，请刷新后检查。");
}
