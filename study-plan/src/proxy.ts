import { NextRequest, NextResponse } from "next/server";
import { FAMILY_ACCESS_COOKIE, verifyFamilyAccessToken } from "@/lib/family-access";

const publicApiPaths = new Set([
  "/api/access/login",
  "/api/access/logout",
  "/api/access/profile",
  "/api/health",
  "/api/version",
]);

const privateHeaders = { "Cache-Control": "private, no-store", Vary: "Cookie" };

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (request.headers.get("sec-fetch-site") === "cross-site" &&
      !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    return NextResponse.json({ error: "请求来源不正确" }, { status: 403, headers: privateHeaders });
  }
  if (publicApiPaths.has(pathname)) return NextResponse.next();

  const access = verifyFamilyAccessToken(request.cookies.get(FAMILY_ACCESS_COOKIE)?.value);
  if (!access.allowed) {
    const message = access.reason === "unconfigured" ? "访问密码还没有配置" : "请先输入访问密码";
    return NextResponse.json({ error: message }, { status: 401, headers: privateHeaders });
  }

  // Legacy public/uploads links must use the same authorization and media headers.
  if (/^\/uploads\/[^/]+\/[^/]+$/.test(pathname)) {
    const target = request.nextUrl.clone();
    target.pathname = pathname.replace(/^\/uploads\//, "/api/files/");
    return NextResponse.rewrite(target);
  }
  return NextResponse.next();
}

// Next buffers request bodies in Proxy. The streaming upload route authenticates before reading.
export const config = {
  matcher: ["/api/((?!upload$).*)", "/uploads/:path*"],
};
