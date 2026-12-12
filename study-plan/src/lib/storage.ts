import path from "node:path";

function safeStorageSegment(value: string) {
  const normalized = value.replace(/[\\/]/g, "_").replace(/[^a-zA-Z0-9._-]/g, "_");
  if (!normalized || normalized === "." || normalized === "..") {
    throw new Error("Invalid storage path");
  }
  return normalized;
}

export function getStorageRoot() {
  const configured = process.env.STORAGE_ROOT?.trim();
  if (configured) return path.resolve(/*turbopackIgnore: true*/ configured);
  if (process.env.NODE_ENV === "production") return "/var/lib/study-plan/uploads";
  return path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "uploads");
}

export function getStorageFilePath(bucket: string, filename: string) {
  return path.join(
    /*turbopackIgnore: true*/ getStorageRoot(),
    safeStorageSegment(bucket),
    safeStorageSegment(filename),
  );
}

export function getStorageUrl(bucket: string, filename: string) {
  const base = process.env.STORAGE_PUBLIC_BASE_URL?.trim().replace(/\/$/, "") || "/api/files";
  return `${base}/${encodeURIComponent(safeStorageSegment(bucket))}/${encodeURIComponent(safeStorageSegment(filename))}`;
}
