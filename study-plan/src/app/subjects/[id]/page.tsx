"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AddUnit } from "./_home/add-unit";
import { EnglishLinks, MathLinks } from "./_home/study-links";
import { loadSubjectHome, SubjectRequestError } from "./_home/subject-data";

const ChineseLinks = dynamic(() => import("./_home/chinese-links"), { loading: Loading });
const UnitLibrary = dynamic(() => import("./_home/unit-library"), { loading: Loading });

function Loading() {
  return <div role="status" className="max-w-lg mx-auto px-5 py-16">
    <div className="bg-white rounded-2xl border border-stone-200 px-6 py-10 text-center text-stone-500">
      正在加载…
    </div>
  </div>;
}

function SubjectHome({ id }: { id: string }) {
  const [home, setHome] = useState<Awaited<ReturnType<typeof loadSubjectHome>>>();
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [fontSize, setFontSize] = useState(100);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
      setLoadError("加载超时，请重试。");
    }, 30000);
    loadSubjectHome(id, controller.signal).then(result => {
      if (!controller.signal.aborted) setHome(result);
    }).catch(error => {
      if (!controller.signal.aborted) setLoadError(error instanceof SubjectRequestError ? error.message : "加载学科失败，请检查网络后重试。");
    }).finally(() => clearTimeout(timer));
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [id, attempt]);

  if (loadError) return (
    <div className="max-w-lg mx-auto px-5 py-16">
      <div className="bg-white rounded-2xl border border-red-200 px-6 py-10 text-center">
        <p role="alert" className="text-sm text-red-500">{loadError}</p>
        <button
          onClick={() => { setLoadError(""); setAttempt(value => value + 1); }}
          className="mt-4 rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-600 hover:bg-stone-50"
        >重试</button>
      </div>
    </div>
  );
  if (!home) return <Loading />;

  const { kind, subject } = home;
  const scale = fontSize / 100;
  return (
    <div data-school-subject={subject.name} className={`${kind === "english" ? "w-full max-w-3xl" : "max-w-lg"} ${kind === "math" ? "w-full" : ""} mx-auto px-5 py-8`} style={{
      zoom: scale,
      // The fixed profile bar outside this container does not scale with the lesson.
      paddingTop: kind === "english" ? 68 / scale : undefined,
    }}>
      <div className={`flex flex-wrap items-center gap-3 mb-6 ${kind === "english" ? "" : "max-lg:pt-10"}`}>
        <Link href="/" aria-label="返回首页" className="text-stone-400 hover:text-stone-600 text-xl">←</Link>
        <div className="w-3 h-3 rounded-full" style={{ background: "var(--subject-accent)" }} />
        <h1 className="text-2xl font-bold">{subject.name}</h1>
        <div className="flex items-center gap-1 ml-auto" style={{ fontSize: "16px" }}>
          <button aria-label="减小字号" onClick={() => setFontSize(s => Math.max(70, s - 10))} className="w-7 h-7 rounded-lg border border-stone-200 text-stone-500 hover:bg-stone-100 flex items-center justify-center text-sm">A-</button>
          <span className="text-xs text-stone-400 w-8 text-center">{fontSize}%</span>
          <button aria-label="增大字号" onClick={() => setFontSize(s => Math.min(150, s + 10))} className="w-7 h-7 rounded-lg border border-stone-200 text-stone-500 hover:bg-stone-100 flex items-center justify-center text-sm">A+</button>
        </div>
      </div>
      {kind === "english" && <><EnglishLinks id={id} /><AddUnit subjectId={id} inline /></>}
      {kind === "math" && <MathLinks id={id} />}
      {kind === "chinese" && <ChineseLinks id={id} />}
      {kind === "library" && <UnitLibrary subjectId={id} color="var(--subject-accent)" initialUnits={home.units} />}
    </div>
  );
}

export default function SubjectPage() {
  const { id } = useParams<{ id: string }>();
  // Never share a pending request or draft with the next subject.
  return <SubjectHome key={id} id={id} />;
}
