import { getBigQueryClient } from "@/lib/hubble/client";
import { getCached, setCache } from "@/lib/hubble/cache";
import { getMaxBytesBilledLimit } from "@/lib/hubble/config";
import { extractTotalBytesBilled, recordBytesBilled } from "@/lib/hubble/bytes-billed-telemetry";
import { coalesceInflight } from "@/lib/hubble/inflight";
import { resolveDataSource } from "@/lib/data-source";
import { resolveDashboardNetwork, type DashboardNetworkId } from "@/lib/network";
import { FIXTURE_CONTRACTS } from "@/lib/fixtures/raw-data";
import {
  UNAVAILABLE_CONTRACT_BUILD,
  type ContractBuildMetadata,
} from "@/lib/entities/contract-build-metadata";
import { mapContractBuildMetadata, mapWasmHash } from "@/lib/entities/contract-build-metadata-mapper";

const INSTANCE_TABLE = "soroban_contract_data";
const CODE_TABLE = "soroban_contract_code";
const INSTANCE_KEY_TYPE = "ScValTypeScvLedgerKeyContractInstance";
const BUILD_MAX_BYTES_BILLED = 1_073_741_824;
const HORIZON_TIMEOUT_MS = 4_000;

const SAMPLE_WASM_HASH =
  "4a64c8c8502df326f4ce06d98998dc7d8a61575a11d6c0fbd4c60d10dfe28ffa";

/** Fixture contracts with a sample WASM hash. Unknown ids stay unavailable. */
export const FIXTURE_CONTRACT_BUILD: Record<string, ContractBuildMetadata> = {
  [FIXTURE_CONTRACTS.soroswap]: {
    wasmHash: SAMPLE_WASM_HASH,
    executableKind: "wasm",
    lastModifiedLedger: 51_340_700,
    lastModifiedAt: "2024-04-21T20:20:23.000Z",
    codeExtVersion: 1,
    functionCount: 12,
    exportCount: 4,
    instructionCount: 1800,
    source: "fixture",
  },
  [FIXTURE_CONTRACTS.soroswapPool]: {
    wasmHash: "8d151d7c213d1d72437a4bc17173d93b4fee7150bd7ff111e6e55cf698f9e4f9",
    executableKind: "wasm",
    lastModifiedLedger: 50_666_993,
    lastModifiedAt: "2024-03-06T04:16:19.000Z",
    codeExtVersion: 0,
    functionCount: 8,
    exportCount: 3,
    instructionCount: 960,
    source: "fixture",
  },
  [FIXTURE_CONTRACTS.soroswapRouter]: {
    wasmHash: "327edc2902457a23eb19d9150fdc3e3688f8b1246b01ce57965684192a5655c9",
    executableKind: "wasm",
    lastModifiedLedger: 50_666_990,
    lastModifiedAt: "2024-03-06T04:16:02.000Z",
    codeExtVersion: 0,
    functionCount: 6,
    exportCount: 2,
    instructionCount: 640,
    source: "fixture",
  },
};

type QueryRunner = (
  query: string,
  params: Record<string, string>,
) => Promise<unknown[]>;

type HorizonFetcher = (url: string) => Promise<unknown>;

const inflight = new Map<string, Promise<ContractBuildMetadata>>();

export function contractBuildBytesBilledLimit(): number {
  return Math.min(getMaxBytesBilledLimit(), BUILD_MAX_BYTES_BILLED);
}

/** Bronze Hubble dataset that holds optional Soroban ledger-entry tables. */
export function resolveHubbleBronzeDataset(
  network: DashboardNetworkId = resolveDashboardNetwork(),
): string {
  const forced = process.env.LUMENMAP_HUBBLE_BRONZE_DATASET?.trim();
  if (forced) return forced;
  if (network === "testnet") {
    return process.env.LUMENMAP_TESTNET_HUBBLE_BRONZE_DATASET?.trim() ?? "";
  }
  return "crypto-stellar.crypto_stellar";
}

function assertDataset(dataset: string): void {
  if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_]+$/.test(dataset)) {
    throw new Error("Invalid Hubble dataset");
  }
}

export function contractInstanceQuery(dataset: string): string {
  assertDataset(dataset);
  return `SELECT contract_id, contract_key_type, val_decoded, last_modified_ledger, closed_at, deleted, ledger_sequence FROM \`${dataset}.${INSTANCE_TABLE}\` WHERE contract_id = @id AND contract_key_type = '${INSTANCE_KEY_TYPE}' AND (deleted IS NULL OR deleted = FALSE) ORDER BY ledger_sequence DESC LIMIT 1`;
}

export function contractCodeQuery(dataset: string): string {
  assertDataset(dataset);
  return `SELECT contract_code_hash, last_modified_ledger, closed_at, deleted, ledger_sequence, contract_code_ext_v, n_functions, n_exports, n_instructions FROM \`${dataset}.${CODE_TABLE}\` WHERE contract_code_hash = @hash AND (deleted IS NULL OR deleted = FALSE) ORDER BY ledger_sequence DESC LIMIT 1`;
}

export function resolveHorizonBaseUrl(
  network: DashboardNetworkId = resolveDashboardNetwork(),
): string {
  const forced = process.env.LUMENMAP_HORIZON_URL?.trim();
  if (forced) return forced.replace(/\/$/, "");
  return network === "testnet"
    ? "https://horizon-testnet.stellar.org"
    : "https://horizon.stellar.org";
}

export function horizonContractUrl(
  id: string,
  network: DashboardNetworkId = resolveDashboardNetwork(),
): string {
  return `${resolveHorizonBaseUrl(network)}/contracts/${id}`;
}

async function runLiveQuery(
  query: string,
  params: Record<string, string>,
): Promise<unknown[]> {
  const client = getBigQueryClient();
  if (!client) throw new Error("BigQuery client is not configured");
  const [job] = await client.createQueryJob({
    query,
    params,
    maximumBytesBilled: contractBuildBytesBilledLimit().toString(),
  });
  const [rows] = await job.getQueryResults();
  try {
    const [metadata] = await job.getMetadata();
    recordBytesBilled(extractTotalBytesBilled(metadata));
  } catch {
    // Telemetry cannot affect this optional panel field.
  }
  return rows as unknown[];
}

async function fetchHorizonContract(url: string): Promise<unknown> {
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(HORIZON_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`Horizon contract lookup failed (${response.status})`);
  }
  return response.json() as Promise<unknown>;
}

function unavailable(source: ContractBuildMetadata["source"]): ContractBuildMetadata {
  return { ...UNAVAILABLE_CONTRACT_BUILD, source };
}

/**
 * Optional contract WASM hash and build metadata lookup.
 * Hubble is tried first, then Horizon. Query, schema, and HTTP failures
 * leave the panel fields unavailable instead of failing the dashboard.
 */
export async function loadContractBuildMetadata(
  id: string,
  network: DashboardNetworkId,
  runQuery: QueryRunner = runLiveQuery,
  fetchHorizon: HorizonFetcher = fetchHorizonContract,
): Promise<ContractBuildMetadata> {
  try {
    if (resolveDataSource() === "fixture") {
      return FIXTURE_CONTRACT_BUILD[id] ?? unavailable("fixture");
    }

    const key = `contract-build:v1:${network}:${id}`;
    const cached = getCached<ContractBuildMetadata>(key);
    if (cached) return cached;

    return coalesceInflight(inflight, key, async () => {
      let result = unavailable("hubble");
      try {
        const dataset = resolveHubbleBronzeDataset(network);
        const instanceRows = await runQuery(contractInstanceQuery(dataset), { id });
        const mappedInstance = mapContractBuildMetadata({
          instanceRows,
          source: "hubble",
        });
        let codeRows: unknown[] = [];
        const hash = mapWasmHash(mappedInstance.wasmHash);
        if (hash) {
          try {
            codeRows = await runQuery(contractCodeQuery(dataset), { hash });
          } catch {
            // Code-table drift still leaves the instance hash visible.
          }
        }
        result = mapContractBuildMetadata({
          instanceRows,
          codeRows,
          source: "hubble",
        });
      } catch {
        // Missing bronze tables, bytes caps, and provider errors fall through.
      }

      if (!result.wasmHash && result.executableKind !== "stellar_asset") {
        try {
          const horizonRow = await fetchHorizon(horizonContractUrl(id, network));
          const fromHorizon = mapContractBuildMetadata({
            horizonRow,
            source: "horizon",
          });
          if (fromHorizon.wasmHash || fromHorizon.executableKind !== "unknown") {
            result = fromHorizon;
          }
        } catch {
          // Horizon currently omits a contracts collection; keep unavailable.
        }
      }

      setCache(key, result, result.wasmHash ? 86_400 : 900);
      return result;
    });
  } catch {
    return unavailable("hubble");
  }
}
