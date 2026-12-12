import { NextRequest, NextResponse } from "next/server";
import { readJsonObject } from "@/server/read-json-object";
import { readUnitContent } from "@/server/study-content";

export async function POST(req: NextRequest) {
  const ids = (await readJsonObject(req, 256 * 1024).catch(() => null))?.unit_ids;
  if (!Array.isArray(ids) || !ids.length || ids.some(id => typeof id !== "string" || !id.trim())) {
    return NextResponse.json({ error: "需要unit_ids数组" }, { status: 400 });
  }
  try {
    return NextResponse.json(await readUnitContent(ids));
  } catch {
    return NextResponse.json({ error: "读取单元内容失败，请稍后重试" }, { status: 500 });
  }
}
