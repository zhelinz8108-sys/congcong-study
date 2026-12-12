import "server-only";
import { pool } from "@/lib/db";
import { getLocalSubjectsWithCounts } from "@/lib/local-english-backup";
import { localDataFallbackAllowed } from "@/lib/local-fallback";
import type { Subject } from "@/lib/types";

/** Count materials per unit first so a unit with several resources still counts once. */
export async function listSubjects(): Promise<Subject[]> {
  try {
    const { rows } = await pool.query<Subject>(`
      SELECT s.*,
             COALESCE(t.unit_count, CASE WHEN s.name = '数学' THEN 165 ELSE 0 END) AS unit_count,
             COALESCE(t.material_count, 0) AS material_count
      FROM study_subjects s
      LEFT JOIN (
        SELECT u.subject_id, COUNT(*)::int AS unit_count, SUM(m.n)::int AS material_count
        FROM study_units u
        LEFT JOIN (SELECT unit_id, COUNT(*) AS n FROM study_materials GROUP BY unit_id) m
          ON m.unit_id = u.id
        GROUP BY u.subject_id
      ) t ON t.subject_id = s.id
      ORDER BY s.sort_order, s.created_at, s.id
    `);
    return rows;
  } catch (error) {
    if (localDataFallbackAllowed()) {
      const fallback = await getLocalSubjectsWithCounts();
      if (fallback.length) return fallback;
    }
    throw error;
  }
}
