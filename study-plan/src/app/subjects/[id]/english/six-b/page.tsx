import { getFamilySession } from "@/server/family-session";
import { catalogue, directory } from "@/server/english-six-b/course";
import { SubjectFrame } from "../../_home/subject-frame";
import Directory from "./directory";

export const metadata = { title: "译林英语 · 六年级下册" };
export default async function Page({params}: {params: Promise<{id:string}>}) {
  const {access} = await getFamilySession();
  if (!access.allowed) return null;
  const {id} = await params;
  return <SubjectFrame id={id} name="英语" term="lower">
    <Directory subject={id} lessons={directory} papers={catalogue} />
  </SubjectFrame>;
}
