import {
  UNAVAILABLE_CONTRACT_BUILD,
  type ContractBuildMetadata,
  type ContractBuildSource,
  type ContractExecutableKind,
} from "@/lib/entities/contract-build-metadata";

const WASM_HASH = /^[0-9a-f]{64}$/;
const INSTANCE_KEY_TYPE = "ScValTypeScvLedgerKeyContractInstance";

function asRowList(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (value == null || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  return value as Record<string, unknown>;
}

function unwrapCell(value: unknown): unknown {
  if (value != null && typeof value === "object" && "value" in value) {
    return unwrapCell((value as { value: unknown }).value);
  }
  return value;
}

function parseMaybeJson(value: unknown): unknown {
  const unwrapped = unwrapCell(value);
  if (typeof unwrapped !== "string") return unwrapped;
  const trimmed = unwrapped.trim();
  if (trimmed === "") return null;
  if (
    (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
    (trimmed.startsWith("[") && trimmed.endsWith("]"))
  ) {
    try {
      return JSON.parse(trimmed) as unknown;
    } catch {
      return trimmed;
    }
  }
  return trimmed;
}

/**
 * Coerce a 32-byte hex WASM hash.
 * Null, blank, truncated, and non-hex cells become null.
 */
export function mapWasmHash(value: unknown): string | null {
  const raw = unwrapCell(value);
  if (typeof raw !== "string") return null;
  const hex = raw.trim().toLowerCase().replace(/^0x/, "");
  return WASM_HASH.test(hex) ? hex : null;
}

function mapNonNegativeInt(value: unknown): number | null {
  const raw = unwrapCell(value);
  if (raw == null || raw === "") return null;
  const parsed =
    typeof raw === "bigint"
      ? Number(raw)
      : typeof raw === "number"
        ? raw
        : typeof raw === "string"
          ? Number(raw.trim())
          : Number.NaN;
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.trunc(parsed);
}

function mapPositiveInt(value: unknown): number | null {
  const parsed = mapNonNegativeInt(value);
  if (parsed == null || parsed <= 0) return null;
  return parsed;
}

function mapTimestamp(value: unknown): string | null {
  const raw = unwrapCell(value);
  if (typeof raw !== "string" || raw.trim() === "") return null;
  const time = new Date(raw).getTime();
  if (!Number.isFinite(time)) return null;
  return new Date(time).toISOString();
}

function isDeleted(row: Record<string, unknown>): boolean {
  const deleted = unwrapCell(row.deleted);
  return deleted === true || deleted === "true" || deleted === 1;
}

function readExecutable(value: unknown): {
  wasmHash: string | null;
  executableKind: ContractExecutableKind;
} {
  const decoded = asRecord(parseMaybeJson(value));
  if (!decoded) {
    return { wasmHash: null, executableKind: "unknown" };
  }

  const instance =
    asRecord(decoded.contract_instance) ??
    asRecord(decoded.instance) ??
    decoded;
  const executable = asRecord(parseMaybeJson(instance.executable)) ?? instance;

  if (executable.stellar_asset != null || executable.stellarAsset != null) {
    return { wasmHash: null, executableKind: "stellar_asset" };
  }

  const wasmHash =
    mapWasmHash(executable.wasm) ??
    mapWasmHash(executable.wasm_hash) ??
    mapWasmHash(executable.wasmHash) ??
    mapWasmHash(instance.wasm_hash) ??
    mapWasmHash(decoded.wasm_hash);

  if (wasmHash) {
    return { wasmHash, executableKind: "wasm" };
  }

  return { wasmHash: null, executableKind: "unknown" };
}

export interface MappedInstanceRow {
  wasmHash: string | null;
  executableKind: ContractExecutableKind;
  lastModifiedLedger: number | null;
  lastModifiedAt: string | null;
}

/**
 * Map one Hubble `soroban_contract_data` instance row.
 * Null rows, deleted rows, and non-instance keys are dropped.
 */
export function mapContractInstanceRow(value: unknown): MappedInstanceRow | null {
  const row = asRecord(value);
  if (!row || isDeleted(row)) return null;

  const keyType = unwrapCell(row.contract_key_type);
  if (typeof keyType === "string" && keyType.trim() !== "" && keyType !== INSTANCE_KEY_TYPE) {
    return null;
  }

  const executable = readExecutable(
    row.val_decoded ?? row.valDecoded ?? row.executable ?? row,
  );
  const directHash = mapWasmHash(row.wasm_hash) ?? mapWasmHash(row.wasmHash);
  const wasmHash = executable.wasmHash ?? directHash;
  const executableKind =
    executable.executableKind !== "unknown"
      ? executable.executableKind
      : wasmHash
        ? "wasm"
        : "unknown";

  if (
    wasmHash == null &&
    executableKind === "unknown" &&
    mapPositiveInt(row.last_modified_ledger) == null &&
    mapTimestamp(row.closed_at) == null
  ) {
    return null;
  }

  return {
    wasmHash,
    executableKind,
    lastModifiedLedger: mapPositiveInt(row.last_modified_ledger),
    lastModifiedAt: mapTimestamp(row.closed_at ?? row.last_modified_at),
  };
}

export interface MappedCodeRow {
  wasmHash: string | null;
  lastModifiedLedger: number | null;
  lastModifiedAt: string | null;
  codeExtVersion: number | null;
  functionCount: number | null;
  exportCount: number | null;
  instructionCount: number | null;
}

/**
 * Map one Hubble `soroban_contract_code` row.
 * Null rows, deleted rows, and blank hashes are dropped.
 */
export function mapContractCodeRow(value: unknown): MappedCodeRow | null {
  const row = asRecord(value);
  if (!row || isDeleted(row)) return null;
  const wasmHash =
    mapWasmHash(row.contract_code_hash) ??
    mapWasmHash(row.wasm_hash) ??
    mapWasmHash(row.wasmHash);
  if (!wasmHash) return null;
  return {
    wasmHash,
    lastModifiedLedger: mapPositiveInt(row.last_modified_ledger),
    lastModifiedAt: mapTimestamp(row.closed_at ?? row.last_modified_at),
    codeExtVersion: mapNonNegativeInt(row.contract_code_ext_v),
    functionCount: mapNonNegativeInt(row.n_functions),
    exportCount: mapNonNegativeInt(row.n_exports),
    instructionCount: mapNonNegativeInt(row.n_instructions),
  };
}

/**
 * Map a Horizon-style contract payload.
 * Missing or null `wasm_hash` yields an unavailable hash without throwing.
 */
export function mapHorizonContractRow(value: unknown): MappedInstanceRow | null {
  const row = asRecord(value);
  if (!row) return null;
  const wasmHash = mapWasmHash(row.wasm_hash) ?? mapWasmHash(row.wasmHash);
  const executableKind: ContractExecutableKind = wasmHash
    ? "wasm"
    : row.executable === "stellar_asset" || row.asset != null
      ? "stellar_asset"
      : "unknown";
  if (wasmHash == null && executableKind === "unknown") {
    const ledger = mapPositiveInt(row.last_modified_ledger);
    if (ledger == null) return null;
    return {
      wasmHash: null,
      executableKind,
      lastModifiedLedger: ledger,
      lastModifiedAt: mapTimestamp(row.last_modified_time ?? row.closed_at),
    };
  }
  return {
    wasmHash,
    executableKind,
    lastModifiedLedger: mapPositiveInt(row.last_modified_ledger),
    lastModifiedAt: mapTimestamp(row.last_modified_time ?? row.closed_at),
  };
}

function firstMapped<T>(rows: unknown, mapRow: (value: unknown) => T | null): T | null {
  for (const row of asRowList(rows)) {
    const mapped = mapRow(row);
    if (mapped) return mapped;
  }
  return null;
}

/**
 * Combine Hubble instance/code rows and an optional Horizon payload.
 * Null rows are skipped. Missing sources leave hash and build fields null.
 */
export function mapContractBuildMetadata(input: {
  instanceRows?: unknown;
  codeRows?: unknown;
  horizonRow?: unknown;
  source?: ContractBuildSource;
}): ContractBuildMetadata {
  const instance = firstMapped(input.instanceRows, mapContractInstanceRow);
  const code = firstMapped(input.codeRows, mapContractCodeRow);
  const horizon = mapHorizonContractRow(input.horizonRow);

  const wasmHash = instance?.wasmHash ?? code?.wasmHash ?? horizon?.wasmHash ?? null;
  const executableKind =
    instance?.executableKind && instance.executableKind !== "unknown"
      ? instance.executableKind
      : wasmHash
        ? "wasm"
        : (horizon?.executableKind ?? "unknown");

  if (
    wasmHash == null &&
    executableKind === "unknown" &&
    instance == null &&
    code == null &&
    horizon == null
  ) {
    return {
      ...UNAVAILABLE_CONTRACT_BUILD,
      source: input.source ?? "hubble",
    };
  }

  return {
    wasmHash,
    executableKind,
    lastModifiedLedger:
      instance?.lastModifiedLedger ??
      code?.lastModifiedLedger ??
      horizon?.lastModifiedLedger ??
      null,
    lastModifiedAt:
      instance?.lastModifiedAt ??
      code?.lastModifiedAt ??
      horizon?.lastModifiedAt ??
      null,
    codeExtVersion: code?.codeExtVersion ?? null,
    functionCount: code?.functionCount ?? null,
    exportCount: code?.exportCount ?? null,
    instructionCount: code?.instructionCount ?? null,
    source: input.source ?? (horizon && !instance && !code ? "horizon" : "hubble"),
  };
}
