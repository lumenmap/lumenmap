import { CATEGORY_IDS } from "./charts/category-share";

export type Filters = { category: string; protocol: string };
export type Preset = Filters & { id: string; name: string };
export const limit = 10;
export const key = "lumenmap.filters.v1";
export const validId = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
export function parsePresets(raw: string | null): Preset[] {
  try {
    const rows = JSON.parse(raw ?? "[]");
    if (!Array.isArray(rows)) return [];
    const seen = new Set<string>();
    return rows.filter(p => {
      if (!p || typeof p.id !== "string" || !validId.test(p.id) || seen.has(p.id)
        || typeof p.name !== "string" || !p.name.trim() || p.name.length > 50
        || typeof p.protocol !== "string" || p.protocol.length > 128
        || !["", ...CATEGORY_IDS].includes(p.category)) return false;
      seen.add(p.id);
      return true;
    }).slice(0, limit);
  } catch { return []; }
}
