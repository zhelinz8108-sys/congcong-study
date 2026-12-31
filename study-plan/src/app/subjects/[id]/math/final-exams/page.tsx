import Link from "next/link";
import { cookies } from "next/headers";
import { FAMILY_ACCESS_COOKIE, STUDENT_PROFILE_COOKIE, parseStudentProfileCookie, verifyFamilyAccessToken } from "@/lib/family-access";
import { examSummary, mayDownloadExam } from "@/server/math-final-exams";
import ExamDirectory from "./ExamDirectory";
import "./exams.css";

export const metadata = { title: "期末模拟 · 六上数学" };
export const viewport = { width: "device-width", initialScale: 1, maximumScale: 5 };
export default async function FinalExamsPage({ params }: { params: Promise<{ id: string }> }) {
  const jar = await cookies();
  if (!verifyFamilyAccessToken(jar.get(FAMILY_ACCESS_COOKIE)?.value).allowed) return null;
  const student = parseStudentProfileCookie(jar.get(STUDENT_PROFILE_COOKIE)?.value).id;
  const [records, originalRecords, current] = await Promise.all([examSummary(student, true), examSummary(student, true, true), examSummary(student,false,false,5)]);
  const subject = "/subjects/" + encodeURIComponent((await params).id);
  return <main className="final-exams exam-directory">
    <nav className="exam-breadcrumb" aria-label="返回"><Link href={subject}>← 数学首页</Link></nav>
    <ExamDirectory key={student} directory={subject + "/math/final-exams"} student={student} records={records}
      originalRecords={originalRecords} canPrintKeys={mayDownloadExam("math-final-pack", current)} />
  </main>;
}
