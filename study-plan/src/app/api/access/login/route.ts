import { RequestTooLarge } from "@/server/bounded-body";
import { readJsonObject } from "@/server/read-json-object";
import { NextRequest, NextResponse } from "next/server";
import {
  FAMILY_ACCESS_COOKIE,
  FAMILY_ACCESS_MAX_AGE,
  STUDENT_PROFILE_COOKIE,
  createFamilyAccessToken,
  encodeStudentProfile,
  isFamilyAccessConfigured,
  normalizeStudentProfile,
  verifyFamilyPassword,
} from "@/lib/family-access";

export const dynamic = "force-dynamic";

function shouldUseSecureCookie(request: NextRequest) {
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedProto) return forwardedProto.split(",")[0]?.trim() === "https";
  return new URL(request.url).protocol === "https:";
}

export async function POST(request: NextRequest) {
  if (!isFamilyAccessConfigured()) {
    return NextResponse.json({ error: "访问密码还没有配置" }, { status: 503 });
  }

  let body;
  try {
    body = await readJsonObject(request);
  } catch (error) {
    return NextResponse.json({ error: "登录信息格式错误" }, { status: error instanceof RequestTooLarge ? 413 : 400 });
  }
  const password = typeof body.password === "string" ? body.password : "";

  if (!verifyFamilyPassword(password)) {
    return NextResponse.json({ error: "访问密码不正确" }, { status: 401 });
  }

  const profile = normalizeStudentProfile(body.profile);
  const response = NextResponse.json({ ok: true, profile });
  const secure = shouldUseSecureCookie(request);

  response.cookies.set(FAMILY_ACCESS_COOKIE, createFamilyAccessToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: FAMILY_ACCESS_MAX_AGE,
  });

  response.cookies.set(STUDENT_PROFILE_COOKIE, encodeStudentProfile(profile), {
    httpOnly: false,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: FAMILY_ACCESS_MAX_AGE,
  });

  return response;
}
