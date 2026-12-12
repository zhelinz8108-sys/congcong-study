import { AnnualKnowledgeReader, annualMetadata } from "@/components/annual-knowledge-reader";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type PageProps = { params: Promise<{ id: string; slug: string }> };

async function chapter({ params }: PageProps) {
  const { id, slug } = await params;
  return { id, section: [slug] };
}

export function generateMetadata(props: PageProps) {
  return annualMetadata({ params: chapter(props) }, "english");
}

export default function Page(props: PageProps) {
  return <AnnualKnowledgeReader params={chapter(props)} subject="english" />;
}
