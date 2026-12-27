import { NextRequest, NextResponse } from "next/server";
import { parseStudentProfileCookie, STUDENT_PROFILE_COOKIE } from "@/lib/family-access";
import { getLesson } from "@/lib/math-week";
import { lessons } from "@/server/math-thinking/lessons";
import { readValues, ResponseError } from "@/server/math-thinking/bank";
import { save, Conflict } from "@/server/math-thinking/progress";
import { holidayAccess, holidayHeaders } from "@/server/holiday-math-700/http";
import { readJsonObject } from "@/server/read-json-object";
import { RequestTooLarge } from "@/server/bounded-body";

async function submit(request: NextRequest) {
  const denied = holidayAccess(request, true);
  if (denied) return denied;
  const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: holidayHeaders });
  try {
    const { track: id, item, values, revision, self } = await readJsonObject(request);
    const track = getLesson(id);
    if (!track || typeof item !== "number" || !Number.isSafeInteger(item) || !lessons[track.id][item])
      return reply({ error: "题目不存在。" }, 404);
    if (typeof revision !== "number" || !Number.isSafeInteger(revision) || revision < 0 || revision >= 2147483647)
      throw new ResponseError("请刷新页面后重试。");
    const student = parseStudentProfileCookie(request.cookies.get(STUDENT_PROFILE_COOKIE)?.value).id;
    if (request.method === "PATCH") {
      if (self !== "mastered" && self !== "review") throw new ResponseError("请按要点自评。");
      return reply(await save(student, track.id, item, revision, self));
    }
    const answers = readValues(lessons[track.id][item], values);
    return reply(await save(student, track.id, item, revision, answers));
  } catch (error) {
    if (error instanceof ResponseError) return reply({ error: error.message }, 400);
    if (error instanceof SyntaxError) return reply({ error: "提交内容有误。" }, 400);
    if (error instanceof RequestTooLarge) return reply({ error: "请缩短作答内容。" }, 413);
    if (error instanceof Conflict) return reply({ error: "这道题在其他页面有新进度，请刷新页面核对。" }, 409);
    return reply({ error: "未能保存，请检查网络后重试。" }, 503);
  }
}
export { submit as POST, submit as PATCH };
