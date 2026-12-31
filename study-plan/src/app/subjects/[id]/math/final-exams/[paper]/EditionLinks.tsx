"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { hasFinalDraft } from "./useExamDraft";

export default function EditionLinks({ base, student, number, lower, edition, history }: {
  base:string; student:string; number:number; lower?:boolean; edition:number; history:number[];
}) {
  const latest = lower ? 4 : 5;
  const [local,setLocal] = useState<number[]>([]);
  useEffect(() => {
    const read = () => setLocal((lower ? [2,3] : [4]).filter(v=>hasFinalDraft(student,number,v,!!lower)));
    queueMicrotask(read);
    window.addEventListener("pageshow",read);
    window.addEventListener("storage",read);
    return () => { window.removeEventListener("pageshow",read); window.removeEventListener("storage",read); };
  },[student,number,lower]);
  const other = [...new Set([...history,...local])].filter(v=>v!==edition);
  if (edition!==latest) other.push(latest);
  if (!other.length) return null;
  return <p className="reader-spec">{other.map(v=><Link key={v} prefetch={false} href={base+"?edition="+v}>
    {v===latest ? "打开新版（25 道选择题）" : "查看上一版作答"+(other.length>1 ? " · v"+v : "")} →
  </Link>)}</p>;
}
