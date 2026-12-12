import { NextRequest, NextResponse } from "next/server";
import { getLocalSubjectResponse } from "@/lib/local-english-backup";
import { localDataFallbackAllowed } from "@/lib/local-fallback";
import { readSubject } from "@/server/study-content";

type Params = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const query = req.nextUrl.searchParams;
  const options = {
    metaOnly: query.get("meta") === "1",
    summaryOnly: query.get("summary") === "1",
    listeningSource: query.get("source") === "listening",
    includeUnits: query.get("include_units") === "1",
  };
  let failed = false;
  try {
    const subject = await readSubject(id, options);
    if (subject) return NextResponse.json(subject);
  } catch {
    failed = true;
  }
  if (localDataFallbackAllowed()) {
    const local = await getLocalSubjectResponse(id, options);
    if (local) return NextResponse.json(local);
  }
  return failed
    ? NextResponse.json({ error: "读取学科内容失败，请稍后重试" }, { status: 500 })
    : NextResponse.json({ error: "未找到" }, { status: 404 });
}
