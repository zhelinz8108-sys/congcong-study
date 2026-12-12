import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/db";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  if (!id.trim()) return NextResponse.json({ error: "需要资料ID" }, { status: 400 });
  const { error } = await supabase.from("study_materials").delete().eq("id", id);
  if (error) return NextResponse.json({ error: "删除资料失败" }, { status: 500 });
  return NextResponse.json({ deleted: true });
}
