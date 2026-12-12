import { NextRequest, NextResponse } from "next/server";
import { addWord } from "@/server/study-writes";
import { localDataFallbackAllowed } from "@/lib/local-fallback";
import { readVocabulary } from "@/server/study-content";
import { getLocalWords } from "@/lib/local-english-backup";
import { readJsonObject } from "@/server/read-json-object";

export async function GET(req: NextRequest) {
  const subjectId = req.nextUrl.searchParams.get("subject_id");
  if (!subjectId) return NextResponse.json({ error: "需要subject_id" }, { status: 400 });

  const unassignedOnly = req.nextUrl.searchParams.get("unassigned") === "1";
  try {
    return NextResponse.json(await readVocabulary(subjectId, unassignedOnly));
  } catch {
    const localWords = localDataFallbackAllowed() ? await getLocalWords(subjectId) : null;
    if (localWords) {
      const now = Date.now();
      const words = unassignedOnly ? localWords.filter(word => word.unit_id === null) : localWords;
      const dueCount = words.filter((word) => {
        if (!word.next_review) return true;
        const time = new Date(word.next_review.replace(" ", "T")).getTime();
        return Number.isNaN(time) || time <= now;
      }).length;
      return NextResponse.json({ words, dueCount });
    }

    return NextResponse.json({ error: "读取单词失败，请稍后重试" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const body = await readJsonObject(req).catch(() => null);
  const { subject_id, unit_id = null, word, phonetic = "", meaning = "", example = "" } = body ?? {};
  if (typeof subject_id !== "string" || !subject_id.trim() || typeof word !== "string" || !word.trim()) {
    return NextResponse.json({ error: "学科ID和单词不能为空" }, { status: 400 });
  }
  if ((unit_id !== null && (typeof unit_id !== "string" || !unit_id.trim())) ||
      typeof phonetic !== "string" || typeof meaning !== "string" || typeof example !== "string") {
    return NextResponse.json({ error: "单词内容格式无效" }, { status: 400 });
  }

  try {
    const created = await addWord({
      subject_id: subject_id.trim(), unit_id: unit_id?.trim() ?? null,
      word: word.trim(), phonetic: phonetic.trim(), meaning: meaning.trim(), example: example.trim(),
    });
    if (!created) return NextResponse.json({ error: "未找到学科或所属单元" }, { status: 404 });
    return NextResponse.json(created, { status: 201 });
  } catch {
    return NextResponse.json({ error: "添加单词失败" }, { status: 500 });
  }
}
