import Link from "next/link";
import { getFamilySession } from "@/server/family-session";
import { listSubjects } from "@/server/study-catalogue";

function SubjectIcon({ name, fallback }: { name: string; fallback: string }) {
  const artwork = {
    语文: <>
      <path d="M4 12q10-2 20 4 10-6 20-4v27q-11-2-20 3-9-5-20-3Z" fill="#e69088" />
      <path d="M7 8q9-1 17 4 8-5 17-4v27q-9-1-17 4-8-5-17-4ZM24 13v25" fill="#fff8e5" />
      <path d="m29 10 6-2v14l-3-2-3 3Z" fill="#ec7166" />
      <path d="m11 17 8 2m-8 5 8 2m10 4 8-2" stroke="#b3664c" />
    </>,
    数学: <>
      <rect x="6" y="5" width="36" height="38" rx="8" fill="#f8bd58" />
      <rect x="11" y="10" width="26" height="9" rx="2" fill="#fff8e2" />
      <path d="M13 26h7m-3.5-3.5v7M28 26h7M13.5 33l6 6m0-6-6 6M28 34h7m-7 4h7" />
    </>,
    英语: <>
      <path d="M8 12 32 4q3-1 4 3l8 26q1 3-2 4L18 44Z" fill="#ffce69" />
      <rect x="5" y="9" width="33" height="30" rx="6" fill="#ffb27d" />
      <path d="m10 31 5-15h2l5 15m-10-5h8m12-3c-3-5-9 1-7 6 2 4 7 1 7-3m0-4v9" strokeWidth="2.5"/>
    </>,
  };
  if (!Object.hasOwn(artwork, name)) return <span className="text-3xl" aria-hidden="true">{fallback}</span>;
  return <svg aria-hidden="true" viewBox="0 0 48 48" width="46" height="46" fill="none"
    stroke="#683720" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" className="shrink-0">
    {artwork[name as keyof typeof artwork]}
  </svg>;
}

export default async function Home() {
  const { access } = await getFamilySession();
  if (!access.allowed) return null;
  const subjects = await listSubjects();

  return (
    <main className="mx-auto w-full max-w-lg px-5 pt-24 pb-10">
      <div className="mb-9 text-center">
        <h1 className="mb-3 text-3xl font-bold">
          聪聪<span className="relative isolate after:absolute after:-z-10 after:inset-x-0 after:bottom-0 after:h-2 after:-rotate-1 after:rounded-full after:bg-honey-200">学习计划</span>
        </h1>
        <p className="text-sm text-parchment-500">选择科目，进入对应学习内容</p>
      </div>

      <div className="space-y-4">
        {subjects.map(subject => (
          <Link
            key={subject.id}
            href={`/subjects/${subject.id}`}
            data-school-subject={subject.name}
            className="flex items-center gap-4 rounded-2xl border border-parchment-200 border-l-4 bg-white px-5 py-5 shadow-sm shadow-parchment-800/5 transition-colors hover:border-clay-300 hover:bg-clay-50 sm:px-6"
            style={{ borderLeftColor: "var(--subject-accent)" }}
          >
            <SubjectIcon name={subject.name} fallback={subject.icon} />
            <div className="min-w-0 flex-1">
              <span className="block text-2xl font-bold wrap-anywhere">{subject.name}</span>
              <span className="text-sm text-parchment-500">
                {subject.unit_count ?? 0} 单元 · {subject.material_count ?? 0} 资料
              </span>
            </div>
            <span aria-hidden="true" className="text-xl font-bold" style={{color: "var(--subject-accent)"}}>→</span>
          </Link>
        ))}
      </div>
    </main>
  );
}
