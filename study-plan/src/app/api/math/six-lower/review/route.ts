import { readFile } from "node:fs/promises";
import path from "node:path";
import type { NextRequest } from "next/server";
import { holidayAccess, holidayHeaders } from "@/server/holiday-math-700/http";
export async function GET(req: NextRequest) {
  const denied = holidayAccess(req);
  if (denied) return denied;
  const data = await readFile(
    path.join(process.cwd(), "content/six-lower/review.pdf"),
  );
  return new Response(new Uint8Array(data), {
    headers: {
      ...holidayHeaders,
      "Content-Type": "application/pdf",
      "Content-Disposition": "attachment; filename=Grade6-Math-2-Review.pdf",
    },
  });
}
