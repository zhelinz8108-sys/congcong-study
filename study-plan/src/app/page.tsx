import Link from "next/link";
import { getFamilySession } from "@/server/family-session";
import { listSubjects } from "@/server/study-catalogue";

export default async function Home() {
  const { access } = await getFamilySession();
  if (!access.allowed) return null;
  const subjects = await listSubjects();

  const icons: Record<string, string> = {
    语文: "📖",
    数学: "🧮",
    英语: "🔤",
  };

  return (
    <div className="mx-auto max-w-md px-5 py-10">
      <div className="mb-10 text-center">
        <h1 className="mb-2 text-3xl font-bold">聪聪学习计划</h1>
        <p className="text-sm text-stone-400">选择科目，进入对应学习内容</p>
      </div>

      <div className="space-y-4">
        {subjects.map((subject) => (
          <Link
            key={subject.id}
            href={`/subjects/${subject.id}`}
            className="block rounded-2xl border border-stone-200 bg-white p-6 shadow-sm transition-colors hover:border-stone-400"
            style={{ borderLeftWidth: 4, borderLeftColor: subject.color }}
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="text-3xl">{icons[subject.name] ?? subject.icon}</span>
                <span className="text-2xl font-bold">{subject.name}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-stone-400">
                  {subject.unit_count ?? 0} 单元 · {subject.material_count ?? 0} 资料
                </span>
                <span className="text-stone-400">→</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
