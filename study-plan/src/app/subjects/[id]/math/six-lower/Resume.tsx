"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { hasLowerDraft } from "../final-exams/[paper]/useExamDraft";

// Check once, before mounting a blank form. A second tab may later start
// saving drafts, but it must never replace an exercise already in progress.
export default function Resume({
  student, base, endpoint, item, edition, started, alternate, children,
}: {
  student: string;
  base: string;
  endpoint: string;
  item: number;
  edition: 1 | 2 | 3;
  started: boolean;
  alternate: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const [other, setOther] = useState<boolean>();
  const next = edition === 2 ? 3 : 2;
  const target = base + "?edition=" + next + (item ? "&q=" + item : "");
  useEffect(() => {
    const here = hasLowerDraft(student, endpoint, edition === 2 ? 2 : 3);
    const there = alternate || hasLowerDraft(student, endpoint, next);
    if (!started && !here && (there || edition === 2)) {
      router.replace(target);
      return;
    }
    queueMicrotask(() => setOther(there));
  }, [student, endpoint, edition, started, alternate, next, target, router]);
  if (!started && other === undefined) return <p role="status">正在确认本机草稿…</p>;
  return <>
    {other && (
      <p className="lower-note text-center">
        <Link prefetch={false} href={target}>
          查看{edition === 2 ? "更新后" : "更新前"}的作答 →
        </Link>
      </p>
    )}
    {children}
  </>;
}
