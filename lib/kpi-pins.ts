import type { KpiMetricId } from "@/lib/metrics/definitions";

export const KPI_PINS_STORAGE_KEY = "lumenmap.kpi-pins.v1";
export const KPI_PINS_URL_PARAM = "kpis";

export const DEFAULT_KPI_ORDER: readonly KpiMetricId[] = [
  "totalOps",
  "sorobanShare",
  "topCategory",
  "activeContracts",
  "activeWallets",
  "activeDestinationAccounts",
];

const VALID_KPI_SET = new Set<KpiMetricId>(DEFAULT_KPI_ORDER);

export function isValidKpiMetricId(value: string): value is KpiMetricId {
  return VALID_KPI_SET.has(value as KpiMetricId);
}

/**
 * Parses a serialized KPI pin list (JSON array or comma-separated string).
 * Invalid keys and duplicates are ignored safely; an empty or invalid result
 * falls back to DEFAULT_KPI_ORDER.
 */
export function parseKpiPins(raw: string | null | undefined): KpiMetricId[] {
  if (!raw || typeof raw !== "string") {
    return [...DEFAULT_KPI_ORDER];
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return [...DEFAULT_KPI_ORDER];
  }

  let candidates: unknown[] = [];
  if (trimmed.startsWith("[")) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (!Array.isArray(parsed)) {
        return [...DEFAULT_KPI_ORDER];
      }
      candidates = parsed;
    } catch {
      return [...DEFAULT_KPI_ORDER];
    }
  } else {
    candidates = trimmed.split(",").map((part) => part.trim());
  }

  const seen = new Set<KpiMetricId>();
  const valid: KpiMetricId[] = [];
  for (const item of candidates) {
    if (typeof item === "string" && isValidKpiMetricId(item) && !seen.has(item)) {
      seen.add(item);
      valid.push(item);
    }
  }

  return valid.length > 0 ? valid : [...DEFAULT_KPI_ORDER];
}

export function serializeKpiPins(pins: readonly KpiMetricId[]): string {
  const seen = new Set<KpiMetricId>();
  const valid: KpiMetricId[] = [];
  for (const id of pins) {
    if (isValidKpiMetricId(id) && !seen.has(id)) {
      seen.add(id);
      valid.push(id);
    }
  }
  return JSON.stringify(valid.length > 0 ? valid : DEFAULT_KPI_ORDER);
}

export function serializeKpiPinsParam(pins: readonly KpiMetricId[]): string {
  const seen = new Set<KpiMetricId>();
  const valid: KpiMetricId[] = [];
  for (const id of pins) {
    if (isValidKpiMetricId(id) && !seen.has(id)) {
      seen.add(id);
      valid.push(id);
    }
  }
  return (valid.length > 0 ? valid : DEFAULT_KPI_ORDER).join(",");
}

export function toggleKpiPin(
  current: readonly KpiMetricId[],
  id: KpiMetricId,
): KpiMetricId[] {
  if (!isValidKpiMetricId(id)) {
    return [...current];
  }
  if (current.includes(id)) {
    const next = current.filter((item) => item !== id);
    return next.length > 0 ? next : [...DEFAULT_KPI_ORDER];
  }
  return [...current, id];
}

export function moveKpiPin(
  current: readonly KpiMetricId[],
  id: KpiMetricId,
  direction: -1 | 1,
): KpiMetricId[] {
  const index = current.indexOf(id);
  if (index === -1) return [...current];
  const target = index + direction;
  if (target < 0 || target >= current.length) return [...current];
  const next = [...current];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export function loadKpiPins(options?: {
  search?: string;
  storage?: Pick<Storage, "getItem"> | null;
}): KpiMetricId[] {
  if (options?.search) {
    const params = new URLSearchParams(options.search);
    const urlValue = params.get(KPI_PINS_URL_PARAM);
    if (urlValue && urlValue.trim().length > 0) {
      return parseKpiPins(urlValue);
    }
  }
  try {
    const stored = options?.storage?.getItem(KPI_PINS_STORAGE_KEY);
    return parseKpiPins(stored);
  } catch {
    return [...DEFAULT_KPI_ORDER];
  }
}

export function saveKpiPins(
  pins: readonly KpiMetricId[],
  storage?: Pick<Storage, "setItem"> | null,
): void {
  try {
    storage?.setItem(KPI_PINS_STORAGE_KEY, serializeKpiPins(pins));
  } catch {
    // Ignore storage quota or private-browsing errors.
  }
}
