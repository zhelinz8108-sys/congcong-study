import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/db";
import { readJsonObject } from "@/server/read-json-object";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const body = await readJsonObject(req).catch(() => null);
  if (!body || (body.name !== undefined && (typeof body.name !== "string" || !body.name.trim()))) {
    return NextResponse.json({ error: "单元名称无效" }, { status: 400 });
  }

  const query = supabase.from("study_units");
  if (body.name !== undefined) query.update({ name: body.name.trim() });
  const { data: updated, error } = await query.select("*").eq("id", id).single();
  if (error) return NextResponse.json({ error: "保存单元失败" }, { status: 500 });
  if (!updated) return NextResponse.json({ error: "未找到单元" }, { status: 404 });
  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  const { error, count } = await supabase.from("study_units").delete().eq("id", id);
  if (error) return NextResponse.json({ error: "删除单元失败" }, { status: 500 });
  if (count === 0) return NextResponse.json({ error: "未找到单元" }, { status: 404 });
  return NextResponse.json({ deleted: true });
}
