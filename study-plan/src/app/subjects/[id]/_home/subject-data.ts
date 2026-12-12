import type { Subject, Unit } from "@/lib/types";

type SubjectHome =
  | { kind: "english" | "math" | "chinese"; subject: Subject }
  | { kind: "library"; subject: Subject; units: Unit[] };

// Only errors authored on this client are safe to show verbatim.
export class SubjectRequestError extends Error {}

export async function request<T>(url: string, init: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) {
    if (response.status === 401) throw new SubjectRequestError("登录已失效，请刷新页面后重新登录。");
    if (response.status === 413) throw new SubjectRequestError("文件太大，请压缩后再上传。");
    throw new SubjectRequestError(`请求失败（${response.status}），请重试。`);
  }
  return response.json();
}

export function post<T>(url: string, body: object) {
  return request<T>(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** Only custom subjects display material and word lists. */
export async function loadSubjectHome(id: string, signal: AbortSignal): Promise<SubjectHome> {
  const url = "/api/subjects/" + encodeURIComponent(id);
  const subject = await request<Subject>(url + "?meta=1", { signal });
  if (signal.aborted) throw signal.reason;
  if (!subject?.name) throw new SubjectRequestError("无法读取学科信息，请重试。");
  switch (subject.name) {
    case "英语": return { kind: "english", subject };
    case "数学": return { kind: "math", subject };
    case "语文": return { kind: "chinese", subject };
    default: {
      const { units } = await request<{ units: Unit[] }>(url, { signal });
      if (!Array.isArray(units)) throw new SubjectRequestError("无法读取单元列表，请重试。");
      return { kind: "library", subject, units };
    }
  }
}
