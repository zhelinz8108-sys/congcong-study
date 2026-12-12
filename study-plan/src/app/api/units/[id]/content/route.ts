import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/db";
import { getLocalUnitContent } from "@/lib/local-english-backup";
import { localDataFallbackAllowed } from "@/lib/local-fallback";
import { getSentenceText } from "@/lib/sentences";
import { readUnitContent } from "@/server/study-content";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Params) {
  const { id } = await params;
  try {
    const [{ data: unit, error }, { wordsByUnit, materialsByUnit }] = await Promise.all([
      supabase.from("study_units").select("*").eq("id", id).single(),
      readUnitContent([id]),
    ]);
    if (error) throw error;
    if (unit) {
      return NextResponse.json({
        unit,
        words: wordsByUnit[id] ?? [],
        materials: materialsByUnit[id] ?? [],
        sentenceText: getSentenceText(unit.name, unit.group_name),
      });
    }
  } catch {
    if (!localDataFallbackAllowed()) {
      return NextResponse.json({ error: "读取单元内容失败，请稍后重试" }, { status: 500 });
    }
  }
  if (localDataFallbackAllowed()) {
    const local = await getLocalUnitContent(id);
    if (local) return NextResponse.json(local);
  }
  return NextResponse.json({ error: "未找到单元" }, { status: 404 });
}
