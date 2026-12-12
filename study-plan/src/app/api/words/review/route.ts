import { NextRequest, NextResponse } from "next/server";
import { readJsonObject } from "@/server/read-json-object";
import { reviewWord } from "@/server/word-review";

export async function POST(req: NextRequest) {
  const body = await readJsonObject(req).catch(() => null);
  const { word_id, quality } = body ?? {};
  if (typeof word_id !== "string" || !word_id.trim() || typeof quality !== "number" ||
      !Number.isInteger(quality) || quality < 0 || quality > 3) {
    return NextResponse.json({ error: "需要单词ID和 0 到 3 的整数评分" }, { status: 400 });
  }
  try {
    const updated = await reviewWord(word_id.trim(), quality);
    if (!updated) return NextResponse.json({ error: "单词不存在" }, { status: 404 });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "保存复习记录失败，请稍后重试" }, { status: 500 });
  }
}
