/** Persisted collapse state for the Home page pillar sections. */
export const HOME_COLLAPSE_STORAGE_KEY = "wpa-home-collapsed";

export function parseCollapsed(raw: string | null): Set<string> {
  if (!raw) return new Set<string>();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set<string>();
    return new Set(parsed.filter((v): v is string => typeof v === "string"));
  } catch {
    return new Set<string>();
  }
}

export function serializeCollapsed(collapsed: Set<string>): string {
  return JSON.stringify([...collapsed]);
}

export function toggleCollapsed(collapsed: Set<string>, id: string): Set<string> {
  const next = new Set(collapsed);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

export function expandCollapsed(collapsed: Set<string>, id: string): Set<string> {
  if (!collapsed.has(id)) return collapsed;
  const next = new Set(collapsed);
  next.delete(id);
  return next;
}
