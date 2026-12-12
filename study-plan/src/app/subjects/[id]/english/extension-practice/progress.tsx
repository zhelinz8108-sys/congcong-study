import type { useGrade6BankProgress } from "@/lib/grade6-bank-progress";

export type PracticeProgress = ReturnType<typeof useGrade6BankProgress>;

const status = {
  loading: "正在读进度…",
  saved: "",
  saving: "正在保存…",
  offline: "暂时连不上云端，草稿已保留在本机。",
  conflict: "其他页面更新过答案，请核对本机草稿再提交。",
  legacy: "原作答已保留，重新填写后保存。",
};

export function ProgressStatus({ ready, sync }: Pick<PracticeProgress, "ready" | "sync">) {
  if (sync === "saved") return null;
  if (sync === "saving") return <span role="status" className="sr-only">{status[sync]}</span>;
  return <p className="py-2 text-sm text-teal-800" role="status">
    {status[sync]} {!ready && sync !== "loading" && <button className="underline" onClick={() => window.location.reload()}>重新加载</button>}
  </p>;
}
