import { NextRequest, NextResponse } from "next/server";
import {
  parseStudentProfileCookie,
  STUDENT_PROFILE_COOKIE,
} from "@/lib/family-access";
import { validSeries, validIndex } from "@/lib/six-lower";
import { holidayAccess, holidayHeaders } from "@/server/holiday-math-700/http";
import { cleanExamValues, ExamInputError } from "@/server/math-final-grading";
import { bookAt, revised } from "@/server/six-lower/editions";
import { save, Conflict } from "@/server/six-lower/records";

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: holidayHeaders });
async function write(
  req: NextRequest,
  { params }: { params: Promise<{ series: string; book: string }> },
) {
  const denied = holidayAccess(req, true);
  if (denied) return denied;
  const { series, book } = await params;
  const index = req.nextUrl.searchParams.get("item");
  if (
    !validSeries(series) ||
    !validIndex(series, book) ||
    (series === "practice"
      ? !/^([1-9]\d?|100)$/.test(index ?? "")
      : index !== null)
  )
    return json({ error: "没有这份练习。" }, 404);
  try {
    const raw = await req.text();
    if (Buffer.byteLength(raw) > 128 * 1024)
      return json({ error: "作答过长。" }, 413);
    const obj = JSON.parse(raw);
    if (
      !obj ||
      (obj.edition !== 1 && obj.edition !== 2 && obj.edition !== 3 && obj.edition !== 4) ||
      (obj.edition === 4 && (series !== "final" || +book < 7)) ||
      (obj.edition === 3 && !revised(series, +book, Number(index))) ||
      !Number.isSafeInteger(obj.revision) ||
      obj.revision < 0 ||
      obj.revision >= 2147483647 ||
      Object.keys(obj).some(
        (k) => !["revision", "values", "edition"].includes(k),
      )
    )
      throw new ExamInputError("请刷新后重新检查作答。");
    const student = parseStudentProfileCookie(
      req.cookies.get(STUDENT_PROFILE_COOKIE)?.value,
    ).id;
    const edition: 1 | 2 | 3 | 4 = obj.edition;
    const paper = bookAt(edition, series, +book, Number(index)),
      submit = req.method === "POST";
    const values = cleanExamValues(paper.questions, obj.values, submit);
    return json(
      await save(
        { student, edition, series, book: +book, item: Number(index) },
        paper,
        values,
        obj.revision,
        submit,
      ),
    );
  } catch (e) {
    if (e instanceof Conflict)
      return json({ error: e.message, state: e.current }, 409);
    if (e instanceof SyntaxError || e instanceof ExamInputError)
      return json(
        { error: e instanceof ExamInputError ? e.message : "作答格式有误。" },
        400,
      );
    return json({ error: "暂时无法保存，请稍后重试。" }, 503);
  }
}
export { write as PUT, write as POST };
