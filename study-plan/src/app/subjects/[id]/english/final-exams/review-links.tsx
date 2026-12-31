import Link from "next/link";
import { letter, type ExamSection, type Explanation } from "@/lib/english-finals";

export function questionBank(section: ExamSection) {
  if (section.bank.length) return section.bank;
  const first = section.questions[0].options;
  return section.title === "补全对话" && first.length > 0 && section.questions.every(q =>
    q.options.length === first.length && q.options.every((value, i) => value === first[i])) ? first : [];
}

export function AnswerText({ mark, options }: { mark: Explanation; options: string[] }) {
  const choice = options.indexOf(mark.answers[0]);
  return <>{choice >= 0 ? letter(choice) + ". " : ""}{mark.answers.join(" / ").replaceAll(" | ", "、")}</>;
}

export function Topic({ point, base, label }: { point: string; base: string; label: string }) {
  const [unit, n] = point.split(".").map(Number);
  return <Link prefetch={false} href={base + "/term-review/" + unit + "?point=" + n}>
    Unit {unit} · {label} →</Link>;
}

export function ReviewLinks({ mark, base }: { mark: Explanation; base: string }) {
  const { source, point, lesson, related } = mark;
  return <>
    {source && <div><Link prefetch={false} href={base + source.href}>
      查看原题 · Unit {source.unit} · {source.title} · 第 {source.page} 页 →
    </Link></div>}
    {point && <Topic point={point} base={base} label={lesson} />}
    {related && <div><Topic point={related.point} base={base} label={related.lesson} /></div>}
  </>;
}
