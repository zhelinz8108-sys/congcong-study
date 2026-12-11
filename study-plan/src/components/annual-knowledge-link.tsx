import Link from "next/link";
import { annualKnowledgePath, annualSubjects, type AnnualSubject } from "@/lib/annual-knowledge";
import styles from "./annual-knowledge.module.css";

export function AnnualKnowledgeLink({ subjectId, subject }: { subjectId: string; subject: AnnualSubject }) {
  const { name, summary } = annualSubjects[subject];
  return <Link href={annualKnowledgePath(subjectId, subject)} prefetch={false} data-subject={subject} className={styles.entry}>
    <span><strong>六年级{name}全年知识点</strong><small>{summary}</small></span>
    <span aria-hidden="true">→</span>
  </Link>;
}
