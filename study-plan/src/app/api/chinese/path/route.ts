import { NextRequest, NextResponse } from "next/server";
import { getFamilySession } from "@/server/family-session";
import {
  firstSubmissions,
  saveFirstSubmission,
} from "@/server/first-submission";
import { unsafeSubmissionOrigin } from "@/server/submission-request";
import { readJsonObject } from "@/server/read-json-object";
import {
  code,
  grade,
  parseAnswer,
  type ResponseData,
  type Feedback,
} from "@/lib/chinese-path/records";

const scope = "chinese:path:v1";
const fail = (status: number, error: string) =>
  NextResponse.json({ error }, { status });
const result = (data: unknown) =>
  NextResponse.json(data, {
    headers: { "Cache-Control": "private, no-store" },
  });
export async function GET() {
  const { access, profile } = await getFamilySession();
  if (!access.allowed) return fail(403, "请重新登录");
  return result({
    profile: profile.id,
    log: await firstSubmissions(profile.id, scope),
  });
}
class OutOfOrder extends Error {}
export async function POST(request: NextRequest) {
  const { access, profile } = await getFamilySession();
  if (!access.allowed || unsafeSubmissionOrigin(request))
    return fail(403, "请重新登录");
  const body = await readJsonObject(request, 48000).catch(() => null);
  if (!body || body.profile !== profile.id)
    return fail(409, "请刷新页面并检查学习档案");
  const answer = parseAnswer(body.answer);
  if (!answer) return fail(400, "请填写作答内容，检查版本和字数");
  const { week, day, attempt } = answer;
  const id = code(week, day, attempt);
  try {
    const entry = await saveFirstSubmission(
      profile.id,
      scope,
      id,
      answer,
      async (a, client) => {
        if (day === 9 || attempt || day === 5 || day === 6) {
          const previous =
            day === 9
              ? code(week, attempt)
              : attempt
                ? code(week, day, attempt - 1)
                : code(week, day === 5 ? 1 : 2);
          const prior = (
            await firstSubmissions<ResponseData, Feedback>(
              profile.id,
              scope,
              client,
              [previous],
            )
          )[previous];
          if (
            !prior ||
            (day !== 9 && day !== 5 && prior.answer.text === a.text)
          )
            throw new OutOfOrder();
        }
        return grade(a);
      },
    );
    return result({ id, entry });
  } catch (error) {
    if (error instanceof OutOfOrder)
      return fail(409, "需先完成前一次作答，并给出不同的内容。");
    throw error;
  }
}
