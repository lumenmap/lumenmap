import type { ProtocolTag } from "@/lib/types";

export const FILTER_PRESETS_STORAGE_KEY = "lumenmap:filter-presets:v1";
export const MAX_FILTER_PRESETS = 20;

const VALID_TAGS: ReadonlySet<string> = new Set([
  "anchor",
  "dex",
  "payments",
  "infra",
  "nft",
  "other",
]);

export interface FilterPreset {
  id: string;
  name: string;
  excludedCategories: string[];
  protocolTags: ProtocolTag[];
  createdAt: string;
  updatedAt: string;
}

export interface FilterPresetsFile {
  version: 1;
  presets: FilterPreset[];
}

export function isSafePresetId(id: string | null | undefined): id is string {
  return typeof id === "string" && /^[a-zA-Z0-9_-]{1,48}$/.test(id);
}

export function sanitizePresetCategories(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  const seen = new Set<string>();
  for (const item of values) {
    if (typeof item === "string" && item.trim().length > 0 && item.length <= 40) {
      seen.add(item.trim());
    }
  }
  return Array.from(seen).sort();
}

export function sanitizePresetTags(values: unknown): ProtocolTag[] {
  if (!Array.isArray(values)) return [];
  const seen = new Set<ProtocolTag>();
  for (const item of values) {
    if (typeof item === "string" && VALID_TAGS.has(item)) {
      seen.add(item as ProtocolTag);
    }
  }
  return Array.from(seen).sort() as ProtocolTag[];
}

export function normalizePresetName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

export function createFilterPresetId(): string {
  return `fp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function readFilterPresetsFromStorage(
  storage: Pick<Storage, "getItem"> | null = typeof window !== "undefined"
    ? window.localStorage
    : null,
): FilterPreset[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(FILTER_PRESETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<FilterPresetsFile>;
    if (parsed?.version !== 1 || !Array.isArray(parsed.presets)) return [];
    const safe: FilterPreset[] = [];
    for (const item of parsed.presets) {
      if (
        item &&
        typeof item === "object" &&
        isSafePresetId(item.id) &&
        typeof item.name === "string" &&
        normalizePresetName(item.name).length > 0
      ) {
        safe.push({
          id: item.id,
          name: normalizePresetName(item.name).slice(0, 60),
          excludedCategories: sanitizePresetCategories(item.excludedCategories),
          protocolTags: sanitizePresetTags(item.protocolTags),
          createdAt:
            typeof item.createdAt === "string"
              ? item.createdAt
              : new Date().toISOString(),
          updatedAt:
            typeof item.updatedAt === "string"
              ? item.updatedAt
              : new Date().toISOString(),
        });
      }
      if (safe.length >= MAX_FILTER_PRESETS) break;
    }
    return safe;
  } catch {
    return [];
  }
}

export function writeFilterPresetsToStorage(
  presets: FilterPreset[],
  storage: Pick<Storage, "setItem"> | null = typeof window !== "undefined"
    ? window.localStorage
    : null,
): void {
  if (!storage) return;
  try {
    const payload: FilterPresetsFile = {
      version: 1,
      presets: presets.slice(0, MAX_FILTER_PRESETS),
    };
    storage.setItem(FILTER_PRESETS_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota/storage access errors
  }
}

function validatePresetName(
  name: string,
  presets: readonly FilterPreset[],
  exceptId?: string,
): string | null {
  const normalized = normalizePresetName(name);
  if (!normalized) return "Preset name is required.";
  if (normalized.length > 60) return "Preset name must be 60 characters or fewer.";
  const duplicate = presets.some(
    (p) =>
      p.id !== exceptId &&
      normalizePresetName(p.name).toLowerCase() === normalized.toLowerCase(),
  );
  if (duplicate) return "A preset with this name already exists.";
  return null;
}

export function saveFilterPreset(input: {
  name: string;
  excludedCategories: readonly string[];
  protocolTags: readonly ProtocolTag[];
  presets: readonly FilterPreset[];
}):
  | { ok: true; presets: FilterPreset[]; saved: FilterPreset }
  | { ok: false; error: string } {
  if (input.presets.length >= MAX_FILTER_PRESETS) {
    return {
      ok: false,
      error: `Maximum of ${MAX_FILTER_PRESETS} filter presets reached. Delete one before saving another.`,
    };
  }
  const err = validatePresetName(input.name, input.presets);
  if (err) return { ok: false, error: err };

  const stamp = new Date().toISOString();
  const saved: FilterPreset = {
    id: createFilterPresetId(),
    name: normalizePresetName(input.name),
    excludedCategories: sanitizePresetCategories(input.excludedCategories),
    protocolTags: sanitizePresetTags(input.protocolTags),
    createdAt: stamp,
    updatedAt: stamp,
  };
  return {
    ok: true,
    presets: [...input.presets, saved],
    saved,
  };
}

export function renameFilterPreset(input: {
  id: string;
  newName: string;
  presets: readonly FilterPreset[];
}):
  | { ok: true; presets: FilterPreset[]; updated: FilterPreset }
  | { ok: false; error: string } {
  const target = input.presets.find((p) => p.id === input.id);
  if (!target) return { ok: false, error: "Preset not found." };
  const err = validatePresetName(input.newName, input.presets, input.id);
  if (err) return { ok: false, error: err };

  const updated: FilterPreset = {
    ...target,
    name: normalizePresetName(input.newName),
    updatedAt: new Date().toISOString(),
  };
  return {
    ok: true,
    presets: input.presets.map((p) => (p.id === input.id ? updated : p)),
    updated,
  };
}

export function deleteFilterPreset(
  id: string,
  presets: readonly FilterPreset[],
): FilterPreset[] {
  return presets.filter((p) => p.id !== id);
}
