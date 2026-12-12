// Navigation only. PEP grammar has its own, unrelated set of six units.
const key = (subjectId: string) => "english-six:unit:" + subjectId;

export function selectedEnglishUnit(subjectId: string) {
  try {
    const value = window.sessionStorage.getItem(key(subjectId));
    return value && /^[1-8]$/.test(value) ? Number(value) : 1;
  } catch {
    return 1;
  }
}

export function rememberEnglishUnit(subjectId: string, unit: number) {
  if (!Number.isInteger(unit) || unit < 1 || unit > 8) return;
  try {
    window.sessionStorage.setItem(key(subjectId), String(unit));
  } catch {
    // Storage is optional. In private browsing, the picker still works in memory.
  }
}
