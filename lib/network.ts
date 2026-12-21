export type DashboardNetworkId = "mainnet" | "testnet";

export type ProvenanceNetworkId = "stellar_mainnet" | "stellar_testnet";

const DEFAULT_MAINNET_DATASET = "crypto-stellar.crypto_stellar_dbt";

/** Metrics that require mainnet Hubble coverage today. */
export const TESTNET_UNSUPPORTED_METRICS = [
  "usdc",
  "protocol_tvl",
  "xlm_volume",
] as const;

export type TestnetUnsupportedMetric =
  (typeof TESTNET_UNSUPPORTED_METRICS)[number];

export function isDashboardNetworkId(
  value: string | null | undefined,
): value is DashboardNetworkId {
  return value === "mainnet" || value === "testnet";
}

/**
 * Resolve active network.
 * Precedence: explicit arg → `LUMENMAP_NETWORK` env → mainnet default.
 * Fixture mode can simulate testnet via `LUMENMAP_NETWORK=testnet`.
 */
export function resolveDashboardNetwork(
  explicit?: string | null,
): DashboardNetworkId {
  if (isDashboardNetworkId(explicit)) return explicit;
  const fromEnv = process.env.LUMENMAP_NETWORK?.trim().toLowerCase();
  if (isDashboardNetworkId(fromEnv)) return fromEnv;
  return "mainnet";
}

export function toProvenanceNetwork(
  network: DashboardNetworkId,
): ProvenanceNetworkId {
  return network === "testnet" ? "stellar_testnet" : "stellar_mainnet";
}

export function networkLabel(network: DashboardNetworkId): string {
  return network === "testnet" ? "Testnet" : "Mainnet";
}

export type NetworkParamIssue = "invalid" | "mixed";

export type ParsedNetworkParam = {
  /** Resolved dashboard network. Invalid or mixed params resolve to mainnet. */
  network: DashboardNetworkId;
  /** True when the query string included a `network` key. */
  specified: boolean;
  issue: NetworkParamIssue | null;
  /** Toast copy when `issue` is set. */
  notice: string | null;
};

export const INVALID_NETWORK_NOTICE =
  "Unknown network in this link. Showing mainnet.";

export const MIXED_NETWORK_NOTICE =
  "This link mixed Stellar networks. Showing mainnet only.";

export const MIXED_PAYLOAD_NOTICE =
  "This view refused mixed-network data.";

export const FIXTURE_TESTNET_PACK_LABEL = "Fixture testnet pack";

function toSearchParams(search: string | URLSearchParams): URLSearchParams {
  if (typeof search !== "string") return search;
  return new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
}

/**
 * Parse the dashboard `network` query param.
 * Accepts only `mainnet` and `testnet`. Unknown values and conflicting
 * repeats fall back to mainnet so one view never mixes networks.
 */
export function parseNetworkSearchParam(
  search: string | URLSearchParams,
): ParsedNetworkParam {
  const params = toSearchParams(search);
  const values = params.getAll("network");
  if (values.length === 0) {
    return {
      network: "mainnet",
      specified: false,
      issue: null,
      notice: null,
    };
  }

  const trimmed = values.map((value) => value.trim());
  const unique = [...new Set(trimmed)];
  if (unique.length > 1) {
    return {
      network: "mainnet",
      specified: true,
      issue: "mixed",
      notice: MIXED_NETWORK_NOTICE,
    };
  }

  const raw = unique[0] ?? "";
  if (!isDashboardNetworkId(raw)) {
    return {
      network: "mainnet",
      specified: true,
      issue: "invalid",
      notice: INVALID_NETWORK_NOTICE,
    };
  }

  return {
    network: raw,
    specified: true,
    issue: null,
    notice: null,
  };
}

export function isNonMainnetNetwork(network: DashboardNetworkId): boolean {
  return network !== "mainnet";
}

/**
 * True when every provenance network matches the selected dashboard network.
 * Empty provenance is treated as matching so loading states stay quiet.
 */
export function provenanceNetworksAgree(
  selected: DashboardNetworkId,
  provenanceNetworks: readonly (string | null | undefined)[],
): boolean {
  const present = provenanceNetworks.filter(
    (value): value is string => Boolean(value),
  );
  if (present.length === 0) return true;
  const expected = toProvenanceNetwork(selected);
  return present.every((value) => value === expected);
}

export function collectActivityProvenanceNetworks(payload: {
  metricProvenance?: {
    operation_count?: { coverage?: { network?: string } };
    transaction_count?: { coverage?: { network?: string } };
    asset_volume?: { coverage?: { network?: string } };
  };
} | null | undefined): string[] {
  if (!payload?.metricProvenance) return [];
  return [
    payload.metricProvenance.operation_count?.coverage?.network,
    payload.metricProvenance.transaction_count?.coverage?.network,
    payload.metricProvenance.asset_volume?.coverage?.network,
  ].filter((value): value is string => Boolean(value));
}

/**
 * BigQuery dataset id (`project.dataset`) for Hubble queries.
 * Env overrides:
 * - `LUMENMAP_BIGQUERY_DATASET` — force any network
 * - `LUMENMAP_MAINNET_BIGQUERY_DATASET` / `LUMENMAP_TESTNET_BIGQUERY_DATASET`
 */
export function resolveHubbleDataset(
  network: DashboardNetworkId = resolveDashboardNetwork(),
): string {
  const forced = process.env.LUMENMAP_BIGQUERY_DATASET?.trim();
  if (forced) return forced;

  if (network === "testnet") {
    const testnet = process.env.LUMENMAP_TESTNET_BIGQUERY_DATASET?.trim();
    if (testnet) return testnet;
    return "";
  }

  const mainnet = process.env.LUMENMAP_MAINNET_BIGQUERY_DATASET?.trim();
  return mainnet || DEFAULT_MAINNET_DATASET;
}

export function isTestnetDatasetConfigured(
  network: DashboardNetworkId = resolveDashboardNetwork(),
): boolean {
  if (network !== "testnet") return true;
  return Boolean(resolveHubbleDataset(network));
}

export function isMetricSupportedOnNetwork(
  metric: string,
  network: DashboardNetworkId,
): boolean {
  if (network !== "testnet") return true;
  return !(TESTNET_UNSUPPORTED_METRICS as readonly string[]).includes(metric);
}

export function unsupportedMetricMessage(metric: string): string {
  return `${metric} is not available on Stellar testnet yet. Switch to mainnet or pick a supported metric.`;
}
