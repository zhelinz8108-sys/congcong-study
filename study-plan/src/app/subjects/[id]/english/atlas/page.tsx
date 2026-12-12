import { canReadEnglishSixKnowledge } from "@/server/english-six-knowledge-access";
import { getEnglishAtlasPages } from "@/server/grade-six-reviews";
import "@/components/english-atlas.css";
import { PageTurner } from "./page-turner";

export const metadata = { title: "六上英语知识点图解 · 聪聪学习计划" };

export default async function EnglishAtlasPage({ params }: { params: Promise<{ id: string }> }) {
  if (!await canReadEnglishSixKnowledge()) return null;
  const { id } = await params;
  const pages = await getEnglishAtlasPages();
  // Preserve the original chapter anchors and fall back to continuous reading
  // if another edition ever stops supplying one section per page.
  const ids = pages.map(page => page.match(/<section id="([\w-]+)"/)?.[1] ?? "");
  const paged = ids.includes("contents") && !ids.includes("") && new Set(ids).size === pages.length;

  return (
    <main className="english-atlas">
      <nav className="ea-nav" aria-label="图册导航">
        <a href={`/subjects/${id}`}>← 英语首页</a>
        <a href="#contents">单元目录</a>
        {paged && <label><input type="checkbox" className="ea-continuous" /> 整册连读</label>}
        <a href="/api/grade-six-reviews/english-atlas?download=1" download>下载本册 PDF</a>
      </nav>
      <article className="ea-article" dangerouslySetInnerHTML={{ __html: pages.join("") }} />
      {paged && <PageTurner ids={ids} />}
      <nav className="ea-nav" aria-label="配套资料">
        <a href="#contents">返回目录</a>
        <a href="/api/grade-six-reviews/english?download=1" download>原版期末复习图册 PDF</a>
        <a href="/api/grade-six-reviews/english-listening?download=1" download>自测听力 MP3</a>
      </nav>
    </main>
  );
}
