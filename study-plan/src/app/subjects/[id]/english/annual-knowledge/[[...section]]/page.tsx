import { AnnualKnowledgeReader, annualMetadata, type AnnualPageProps } from "@/components/annual-knowledge-reader";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function generateMetadata(props: AnnualPageProps) {
  return annualMetadata(props, "english");
}

export default function Page(props: AnnualPageProps) {
  return <AnnualKnowledgeReader {...props} subject="english" />;
}
