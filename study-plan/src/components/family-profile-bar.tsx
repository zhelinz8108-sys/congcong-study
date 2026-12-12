"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { visitPracticePath, keepPracticeRoundActive, retryPracticeFinishes } from "@/lib/practice-round";
import type { StudentProfile } from "@/lib/family-access";

type FamilyProfileBarProps = {
  initialProfile: StudentProfile;
};

export function FamilyProfileBar({ initialProfile }: FamilyProfileBarProps) {
  const pathname = usePathname();
  const [logoutFailed, setLogoutFailed] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => { visitPracticePath(pathname); }, [pathname]);
  useEffect(() => {
    const timer = window.setInterval(keepPracticeRoundActive, 60000);
    window.addEventListener("online", retryPracticeFinishes);
    return () => { window.clearInterval(timer); window.removeEventListener("online", retryPracticeFinishes); };
  }, []);

  if (pathname.startsWith("/access")) return null;

  async function logout() {
    setLoggingOut(true);
    setLogoutFailed(false);
    const response = await fetch("/api/access/logout", { method: "POST" }).catch(() => null);
    if (response?.ok) {
      window.location.replace("/");
      return;
    }
    setLogoutFailed(true);
    setLoggingOut(false);
  }

  return (
    <div className="family-profile-bar fixed right-4 top-4 z-50 flex items-center gap-2 rounded-full border border-parchment-200 bg-white/90 px-3 py-2 text-xs font-bold text-parchment-700 shadow-lg shadow-parchment-900/5 backdrop-blur">
      <span className="rounded-full bg-clay-600 px-2 py-1 text-white">{initialProfile.name}</span>
      <span className="hidden text-parchment-500 sm:inline">小朋友档案</span>
      {logoutFailed && <span role="alert" className="text-red-700">退出失败，请重试</span>}
      <button
        type="button"
        onClick={logout}
        disabled={loggingOut}
        className="rounded-full border border-parchment-200 px-2 py-1 text-parchment-500 transition hover:border-parchment-300 hover:bg-parchment-50 disabled:opacity-60"
      >
        {loggingOut ? "退出中" : "退出"}
      </button>
    </div>
  );
}
