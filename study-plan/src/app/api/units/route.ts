import { NextRequest, NextResponse } from "next/server";
import { readJsonObject } from "@/server/read-json-object";
import { addUnit } from "@/server/study-writes";

export async function POST(req: NextRequest) {
  const body = await readJsonObject(req).catch(() => null);
  const { subject_id, name } = body ?? {};
  if (typeof subject_id !== "string" || !subject_id.trim() || typeof name !== "string" || !name.trim()) {
    return NextResponse.json({ error: "学科ID和名称不能为空" }, { status: 400 });
  }

  try {
    const unit = await addUnit(subject_id.trim(), name.trim());
    if (!unit) return NextResponse.json({ error: "未找到学科" }, { status: 404 });
    return NextResponse.json(unit, { status: 201 });
  } catch {
    return NextResponse.json({ error: "添加单元失败" }, { status: 500 });
  }
}
