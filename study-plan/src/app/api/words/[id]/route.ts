import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/db";
import { readJsonObject } from "@/server/read-json-object";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const body = await readJsonObject(req).catch(() => null);
  if (!body) return NextResponse.json({ error: "单词格式无效" }, { status: 400 });

  const allowedFields = [
    "word", "phonetic", "meaning", "example", "mastered",
    "interval", "repetitions", "ease_factor", "next_review",
    "audio_start", "audio_end",
  ];

  const updateData: Record<string, unknown> = {};
  for (const key of allowedFields) {
    if (body[key] !== undefined) {
      updateData[key] = typeof body[key] === "string" ? body[key].trim() : body[key];
    }
  }

  const query = supabase.from("study_words");
  if (Object.keys(updateData).length > 0) query.update(updateData);
  const { data: updated, error } = await query.select("*").eq("id", id).single();
  if (error) return NextResponse.json({ error: "保存单词失败" }, { status: 500 });
  if (!updated) return NextResponse.json({ error: "未找到单词" }, { status: 404 });
  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const { error, count } = await supabase.from("study_words").delete().eq("id", id);
  if (error) return NextResponse.json({ error: "删除单词失败" }, { status: 500 });
  if (count === 0) return NextResponse.json({ error: "未找到单词" }, { status: 404 });
  return NextResponse.json({ deleted: true });
}
