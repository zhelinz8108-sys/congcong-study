import "server-only";
import type { Lesson } from "@/lib/math-week";
import type { Problem } from "@/lib/math-thinking";
import { weeklyBank } from "@/server/math-week/bank";
import { bank } from "./bank";

export const lessons: Record<Lesson, Problem[]> = { ...bank, ...weeklyBank };
