"use client";

import Link from "next/link";

export default function StudyError({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto max-w-md px-5 py-20 text-center">
      <h1 role="alert" className="text-xl font-bold text-stone-800">暂时无法加载学习内容</h1>
      <p className="mt-3 text-sm text-stone-600">请检查网络连接，稍后再试。</p>
      <div className="mt-6 flex items-center justify-center gap-5">
        <button onClick={retry} className="rounded-xl bg-teal-700 px-5 py-2 text-white">
          重新加载
        </button>
        <Link href="/" className="text-teal-800 underline">返回首页</Link>
      </div>
    </main>
  );
}
