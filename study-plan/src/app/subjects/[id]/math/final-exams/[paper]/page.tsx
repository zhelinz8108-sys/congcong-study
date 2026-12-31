import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { FAMILY_ACCESS_COOKIE, STUDENT_PROFILE_COOKIE, parseStudentProfileCookie, verifyFamilyAccessToken } from "@/lib/family-access";
import { finalExamNames, finalExamNumber, hasOriginalExam, isSprintExam } from "@/lib/math-final-exams";
import { getExamPaper, examState } from "@/server/math-final-exams";
import EditionLinks from "./EditionLinks";
import PaperForm from "./PaperForm";
import "../exams.css";

type PaperProps = {
  params: Promise<{ id: string; paper: string }>;
  searchParams: Promise<{ edition?: string | string[] }>;
};
export const viewport = { width: "device-width", initialScale: 1, maximumScale: 5 };
export async function generateMetadata({ params, searchParams }: PaperProps) {
  const number = finalExamNumber((await params).paper);
  if (!number) return { title: "期末模拟" };
  const original = hasOriginalExam(number) && (await searchParams).edition === "original" ? "（原版）" : "";
  const series = isSprintExam(number) ? "期末冲刺" : "期末模拟";
  return { title: `${series} · ${finalExamNames[number - 1]}${original} · 六上数学` };
}
export default async function FinalExamPaper({ params, searchParams }: PaperProps) {
  const jar = await cookies();
  if (!verifyFamilyAccessToken(jar.get(FAMILY_ACCESS_COOKIE)?.value).allowed) return null;
  const { id, paper } = await params;
  const number = finalExamNumber(paper);
  if (number === null) notFound();
  const { edition } = await searchParams;
  const legacy = edition === "original";
  if (edition !== undefined && !(legacy && hasOriginalExam(number)) && !(number >= 7 && (edition === "4" || edition === "5"))) notFound();
  const sprint = isSprintExam(number);
  const student = parseStudentProfileCookie(jar.get(STUDENT_PROFILE_COOKIE)?.value).id;
  const load = async (prior:boolean) => {
    const book = await getExamPaper(number,legacy,prior);
    return {book,prior,initial:await examState(student,number,book,legacy,prior)};
  };
  const [current, old] = await Promise.all([load(false), number>=7 && !legacy ? load(true) : undefined]);
  const {book,initial,prior} = old && (edition==="4" || (!edition && !current.initial.revision && old.initial.revision)) ? old : current;
  const directory = `/subjects/${encodeURIComponent(id)}/math/final-exams`;
  return (
    <main className="final-exams exam-reader">
      <PaperForm key={`${student}:${number}:${legacy}:${prior}`} prior={prior} number={number} legacy={legacy} student={student} questions={book.questions} initial={initial} directory={directory}>
        <header className="exam-reader-title"><p className="reader-course">六年级上册数学 · {sprint ? "冲刺提高" : "期末模拟"}</p>
          <h1>{sprint ? "冲刺" : "模拟"}{finalExamNames[number - 1]}{legacy && "（原版）"}</h1><p className="reader-spec">50 题{book.questions[0].section !== undefined && <> · 25 道选择题</>}<span>·</span>每题 2 分<span>·</span>满分 100 分</p>
          {old && <EditionLinks base={directory+"/"+number} student={student} number={number} edition={prior?4:5} history={old.initial.revision?[4]:[]} />}
          {legacy && <p className="reader-spec">原版的作答和成绩单独保存。</p>}</header>
      </PaperForm>
    </main>
  );
}
