import { NextResponse } from "next/server";
import { listSubjects } from "@/server/study-catalogue";

export async function GET() {
  try {
    return NextResponse.json(await listSubjects());
  } catch {
    return NextResponse.json({ error: "读取学科列表失败，请稍后重试" }, { status: 500 });
  }
}
