import { NextRequest, NextResponse } from "next/server";
import type { Material } from "@/lib/types";
import { readJsonObject } from "@/server/read-json-object";
import { addMaterial } from "@/server/study-writes";

function isFileType(value: unknown): value is Material["file_type"] {
  return typeof value === "string" && ["audio", "video", "image", "pdf", "other"].includes(value);
}

function isFilePath(value: unknown): value is string | null {
  if (value === null) return true;
  if (typeof value !== "string" || /[\\\s\p{Cc}]/u.test(value)) return false;
  // Uploads use a site-relative path or the configured public storage URL.
  if (value.startsWith("/")) return !value.startsWith("//") && value.length > 1;
  if (!/^https?:\/\//i.test(value)) return false;
  return URL.canParse(value);
}

export async function POST(req: NextRequest) {
  const body = await readJsonObject(req).catch(() => null);
  if (!body) return NextResponse.json({ error: "资料格式无效" }, { status: 400 });
  const { unit_id, name, file_path = null, file_type = "other", file_size = 0 } = body;
  if (typeof unit_id !== "string" || !unit_id.trim() || typeof name !== "string" || !name.trim()) {
    return NextResponse.json({ error: "单元ID和名称不能为空" }, { status: 400 });
  }
  if (!isFileType(file_type) || !isFilePath(file_path) || typeof file_size !== "number" ||
      !Number.isInteger(file_size) || file_size < 0 || file_size > 2_147_483_647) {
    return NextResponse.json({ error: "文件类型、路径或大小无效" }, { status: 400 });
  }

  try {
    const material = await addMaterial({ unit_id: unit_id.trim(), name: name.trim(), file_path, file_type, file_size });
    if (!material) return NextResponse.json({ error: "未找到单元" }, { status: 404 });
    return NextResponse.json(material, { status: 201 });
  } catch {
    return NextResponse.json({ error: "添加资料失败" }, { status: 500 });
  }
}
