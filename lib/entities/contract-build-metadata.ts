export type ContractBuildSource = "hubble" | "horizon" | "fixture";

export type ContractExecutableKind = "wasm" | "stellar_asset" | "unknown";

export interface ContractBuildMetadata {
  wasmHash: string | null;
  executableKind: ContractExecutableKind;
  lastModifiedLedger: number | null;
  lastModifiedAt: string | null;
  codeExtVersion: number | null;
  functionCount: number | null;
  exportCount: number | null;
  instructionCount: number | null;
  source: ContractBuildSource;
}

export const UNAVAILABLE_CONTRACT_BUILD: ContractBuildMetadata = {
  wasmHash: null,
  executableKind: "unknown",
  lastModifiedLedger: null,
  lastModifiedAt: null,
  codeExtVersion: null,
  functionCount: null,
  exportCount: null,
  instructionCount: null,
  source: "hubble",
};

const WASM_HASH = /^[0-9a-f]{64}$/;

/** Formats a mapped WASM hash, or Unavailable when the lookup produced none. */
export function formatWasmHash(value: string | null): string {
  if (!value || !WASM_HASH.test(value)) return "Unavailable";
  return value;
}

/** Formats an optional integer build field without inventing zeros. */
export function formatBuildCount(value: number | null): string {
  if (value == null || !Number.isFinite(value) || value < 0) return "Unavailable";
  return String(Math.trunc(value));
}

/** Formats the last-modified ledger sequence when Hubble or Horizon supplied it. */
export function formatLastModifiedLedger(value: number | null): string {
  if (value == null || !Number.isInteger(value) || value <= 0) {
    return "Unavailable";
  }
  return String(value);
}

/** Formats a UTC last-modified timestamp, or Unavailable when missing. */
export function formatLastModifiedAt(value: string | null): string {
  if (!value) return "Unavailable";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Unavailable";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

/** Labels the contract executable without claiming source verification. */
export function formatExecutableKind(kind: ContractExecutableKind): string {
  if (kind === "wasm") return "WASM";
  if (kind === "stellar_asset") return "Stellar Asset Contract";
  return "Unavailable";
}
