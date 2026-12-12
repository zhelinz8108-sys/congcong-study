import { NextResponse } from "next/server";
import { getFamilySession } from "@/server/family-session";

export const dynamic = "force-dynamic";

export async function GET() {
  const { access, profile } = await getFamilySession();
  const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
  if (!access.allowed) {
    return NextResponse.json({ error: "请先输入访问密码" }, { status: 401, headers });
  }
  return NextResponse.json({ profile }, { headers });
}
