/**
 * Pinned KPI strip persistence (issue #562).
 *
 * Researchers pin a curated subset of headline cards. Selection lives in
 * localStorage and, optionally, in the dashboard `kpis` URL flag so a pin
 * set can be shared. Invalid stored keys are dropped; an empty set falls
 * back to the default strip.
 */

export const KPI_PINS_STORAGE_KEY = "lumenmap:pinned-kpis:v1";
export const KPI_PINS_URL_PARAM = "kpis";

export const KPI_PIN_IDS = [
  "ops",
  "tx",
  "sorobanShare",
  "activeContracts",
  "volume",
  "topCategory",
  "activeWallets",
  "activeDestinationAccounts",
] as const;

export type KpiPinId = (typeof KPI_PIN_IDS)[number];

/** Current dashboard strip. Tx and volume stay optional pins. */
export const DEFAULT_KPI_PINS: readonly KpiPinId[] = [
  "ops",
  "sorobanShare",
  "topCategory",
  "activeContracts",
  "activeWallets",
  "activeDestinationAccounts",
];

export const KPI_PIN_LABELS: Record<KpiPinId, string> = {
  ops: "Total Operations",
  tx: "Total Transactions",
  sorobanShare: "Soroban Share",
  activeContracts: "Active Contracts",
  volume: "Payment Volume",
  topCategory: "Top Category",
  activeWallets: "Active Wallets",
  activeDestinationAccounts: "Active Destinations",
};

const PIN_ALIASES: Record<string, KpiPinId> = {
  ops: "ops",
  totalOps: "ops",
  tx: "tx",
  transactions: "tx",
  sorobanShare: "sorobanShare",
  activeContracts: "activeContracts",
  volume: "volume",
  xlm_volume: "volume",
  xlmVolume: "volume",
  topCategory: "topCategory",
  activeWallets: "activeWallets",
  activeDestinationAccounts: "activeDestinationAccounts",
};

export type KpiPinsFile = {
  version: 1;
  pins: KpiPinId[];
};

export type KpiPinsStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type KpiPinAvailability = {
  tx: boolean;
  volume: boolean;
};

export function isKpiPinId(value: string): value is KpiPinId {
  return (KPI_PIN_IDS as readonly string[]).includes(value);
}

export function resolveKpiPinId(value: unknown): KpiPinId | null {
  if (typeof value !== "string") return null;
  return PIN_ALIASES[value.trim()] ?? null;
}

function uniquePins(ids: KpiPinId[]): KpiPinId[] {
  const seen = new Set<KpiPinId>();
  const next: KpiPinId[] = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    next.push(id);
  }
  return next;
}

/**
 * Normalize a candidate pin list. Unknown keys are ignored. An empty result
 * means the caller should restore the default strip.
 */
export function parseKpiPins(input: unknown): KpiPinId[] {
  const raw = extractPinCandidates(input);
  if (!raw) return [];
  const parsed: KpiPinId[] = [];
  for (const candidate of raw) {
    const id = resolveKpiPinId(candidate);
    if (id) parsed.push(id);
  }
  return uniquePins(parsed);
}

function extractPinCandidates(input: unknown): unknown[] | null {
  if (input == null) return null;
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        return extractPinCandidates(JSON.parse(trimmed));
      } catch {
        return trimmed.split(",").map((part) => part.trim());
      }
    }
    return trimmed.split(",").map((part) => part.trim());
  }
  if (Array.isArray(input)) return input;
  if (typeof input === "object") {
    const file = input as { version?: unknown; pins?: unknown };
    if (file.version !== undefined && file.version !== 1) return [];
    if (Array.isArray(file.pins)) return file.pins;
    return [];
  }
  return null;
}

export function serializeKpiPins(pins: readonly KpiPinId[]): string {
  const payload: KpiPinsFile = {
    version: 1,
    pins: uniquePins(parseKpiPins([...pins])),
  };
  return JSON.stringify(payload);
}

export function serializeKpiPinsParam(pins: readonly KpiPinId[]): string {
  return uniquePins(parseKpiPins([...pins])).join(",");
}

export function pinsEqual(
  left: readonly KpiPinId[],
  right: readonly KpiPinId[],
): boolean {
  if (left.length !== right.length) return false;
  return left.every((id, index) => id === right[index]);
}

export function isDefaultKpiPins(pins: readonly KpiPinId[]): boolean {
  return pinsEqual(pins, DEFAULT_KPI_PINS);
}

/** Empty or fully invalid selections restore the default strip. */
export function fallbackKpiPins(pins: readonly KpiPinId[]): KpiPinId[] {
  return pins.length > 0 ? [...pins] : [...DEFAULT_KPI_PINS];
}

export function readKpiPinsFromStorage(
  storage: Pick<Storage, "getItem"> | null = typeof window !== "undefined"
    ? window.localStorage
    : null,
): KpiPinId[] | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(KPI_PINS_STORAGE_KEY);
    if (raw == null || raw === "") return null;
    return parseKpiPins(raw);
  } catch {
    return [];
  }
}

export function writeKpiPinsToStorage(
  pins: readonly KpiPinId[],
  storage: KpiPinsStorage | null = typeof window !== "undefined"
    ? window.localStorage
    : null,
): void {
  if (!storage) return;
  const normalized = parseKpiPins([...pins]);
  if (normalized.length === 0 || isDefaultKpiPins(normalized)) {
    storage.removeItem(KPI_PINS_STORAGE_KEY);
    return;
  }
  storage.setItem(KPI_PINS_STORAGE_KEY, serializeKpiPins(normalized));
}

export function readKpiPinsFromSearch(search: string): KpiPinId[] | null {
  const params = new URLSearchParams(
    search.startsWith("?") ? search.slice(1) : search,
  );
  if (!params.has(KPI_PINS_URL_PARAM)) return null;
  return parseKpiPins(params.get(KPI_PINS_URL_PARAM) ?? "");
}

export function writeKpiPinsToSearch(
  search: string,
  pins: readonly KpiPinId[] | null,
): string {
  const params = new URLSearchParams(
    search.startsWith("?") ? search.slice(1) : search,
  );
  if (!pins || pins.length === 0 || isDefaultKpiPins(pins)) {
    params.delete(KPI_PINS_URL_PARAM);
  } else {
    params.set(KPI_PINS_URL_PARAM, serializeKpiPinsParam(pins));
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

/**
 * URL flag wins when present so a shared link restores the same strip.
 * Otherwise stored pins apply. Empty results fall back to defaults.
 */
export function resolveKpiPins(input: {
  search?: string | null;
  stored?: readonly KpiPinId[] | null;
}): KpiPinId[] {
  if (input.search != null) {
    const fromUrl = readKpiPinsFromSearch(input.search);
    if (fromUrl) return fallbackKpiPins(fromUrl);
  }
  if (input.stored) return fallbackKpiPins(input.stored);
  return [...DEFAULT_KPI_PINS];
}

export function toggleKpiPin(
  pins: readonly KpiPinId[],
  id: KpiPinId,
): KpiPinId[] {
  const current = fallbackKpiPins(pins);
  if (current.includes(id)) {
    return fallbackKpiPins(current.filter((pin) => pin !== id));
  }
  return [...current, id];
}

export function moveKpiPin(
  pins: readonly KpiPinId[],
  id: KpiPinId,
  direction: -1 | 1,
): KpiPinId[] {
  const current = fallbackKpiPins(pins);
  const index = current.indexOf(id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= current.length) return current;
  const next = current.slice();
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item);
  return next;
}

export function availableKpiPins(
  availability: KpiPinAvailability,
): KpiPinId[] {
  return KPI_PIN_IDS.filter((id) => {
    if (id === "tx") return availability.tx;
    if (id === "volume") return availability.volume;
    return true;
  });
}

export function visibleKpiPins(
  pins: readonly KpiPinId[],
  availability: KpiPinAvailability,
): KpiPinId[] {
  const allowed = new Set(availableKpiPins(availability));
  const visible = fallbackKpiPins(pins).filter((id) => allowed.has(id));
  if (visible.length > 0) return visible;
  return DEFAULT_KPI_PINS.filter((id) => allowed.has(id));
}
