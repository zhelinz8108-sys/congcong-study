import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AnnualKnowledgeDirectory } from "./annual-knowledge-directory";
import { AnnualKnowledgeTable } from "./annual-knowledge-table";
import { annualKnowledgePath, annualSubjects, type AnnualBlock, type AnnualIllustration, type AnnualSubject } from "@/lib/annual-knowledge";
import { canReadEnglishSixKnowledge as canReadFamilyKnowledge } from "@/server/english-six-knowledge-access";
import { readAnnualBook } from "@/server/annual-knowledge";
import styles from "./annual-knowledge.module.css";

export type AnnualPageProps = { params: Promise<{ id: string; section?: string[] }> };

function ChapterBlock({ block, illustrations }: { block: AnnualBlock; illustrations: Record<string, AnnualIllustration> }) {
  switch (block.kind) {
    case "heading":
      return <h2>{block.text}</h2>;
    case "paragraph":
      return <p>{block.text}</p>;
    case "point":
      return <p className={styles.point}><strong>{block.label}</strong>{block.text}</p>;
    case "question":
      return <p className={styles.question}><strong>{block.label}</strong>{block.text}</p>;
    case "answer":
      return <details className={styles.answer}><summary>{block.label.includes("答案") || block.label.includes("参考") ? block.label : "参考答案 · " + block.label}</summary><p>{block.text}</p></details>;
    case "source":
      return <p className={styles.source}><a href={block.text} target="_blank" rel="noreferrer">{block.label} <span aria-hidden="true">↗</span></a></p>;
    case "figure": {
      const image = illustrations[block.id];
      return <figure className={styles.figure}>
        <Image unoptimized src={image.data} width={image.width} height={image.height} alt={image.alt} />
      </figure>;
    }
    case "table":
      return <AnnualKnowledgeTable block={block} />;
  }
}

export async function annualMetadata({ params }: AnnualPageProps, subject: AnnualSubject) {
  const title = `六年级${annualSubjects[subject].name}全年知识点`;
  const { section } = await params;
  if (section?.length === 1 && await canReadFamilyKnowledge()) {
    const chapter = (await readAnnualBook(subject)).sections.find(item => item.slug === section[0]);
    if (chapter) return { title: chapter.title + " · " + title };
  }
  return { title };
}

export async function AnnualKnowledgeReader({ params, subject }: AnnualPageProps & { subject: AnnualSubject }) {
  if (!await canReadFamilyKnowledge()) return null;
  const { id, section: route } = await params;
  if (route && route.length !== 1) notFound();
  const book = await readAnnualBook(subject);
  const base = annualKnowledgePath(id, subject);
  const { name, summary, hub } = annualSubjects[subject];
  const title = `六年级${name}全年知识点`;
  const current = route ? book.sections.findIndex(item => item.slug === route[0]) : -1;
  if (route && current < 0) notFound();
  const section = book.sections[current];
  const prev = book.sections[current - 1];
  const next = book.sections[current + 1];

  return <main className={styles.page} data-subject={subject} data-annual-guide={subject}>
    <div className={styles.wrap}>
      <nav className={styles.top} aria-label="阅读导航">
        <Link href={section ? base : `/subjects/${id}`}>← {section ? "全年目录" : name + "首页"}</Link>
        {section ? <span>第 {current + 1} / {book.sections.length} 节</span> :
          <Link href={`/subjects/${id}/${hub}`}>六上知识点</Link>}
      </nav>
      <header className={styles.hero}>
        <p className={styles.eyebrow}>{section ? section.group : "江苏无锡 · 六年级上下册"}</p>
        <h1>{section?.title ?? title}</h1>
        <p>{section?.subtitle ?? summary}</p>
      </header>
      {section ? <>
        <article key={section.slug} className={styles.article} data-annual-section={section.slug}>
          {section.blocks.map((block, i) => <ChapterBlock key={i} block={block} illustrations={book.illustrations} />)}
        </article>
        {section.related && <nav className={styles.related} aria-label="配套练习与答案">
          {section.related.map(slug => <Link key={slug} href={`${base}/${slug}`}>{book.sections.find(item => item.slug === slug)?.title} →</Link>)}
        </nav>}
        <nav className={styles.next} aria-label="章节切换">
          {prev && <Link href={`${base}/${prev.slug}`}><small>← 上一节</small><strong>{prev.title}</strong></Link>}
          {next && <Link href={`${base}/${next.slug}`}><small>下一节 →</small><strong>{next.title}</strong></Link>}
          <Link href={base}>返回全年目录</Link>
        </nav>
      </> : <>
        <p className={styles.edition}>上册按 2026 年秋公开教材整理。下册参照已公开版本，2027 年春请对照学校实发课本。</p>
        <AnnualKnowledgeDirectory base={base} sections={book.sections.map(({ title, subtitle, slug, group, terms }) => ({ title, subtitle, slug, group, terms }))} />
      </>}
    </div>
  </main>;
}
