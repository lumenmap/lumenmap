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

export interface NetworkDeepLinkResult {
  network: DashboardNetworkId;
  explicit: boolean;
  fellBack: boolean;
  reason: "ok" | "mixed" | "invalid";
  warning: string | null;
}

/**
 * Validate URL `network` parameters cleanly without silently mixing networks.
 */
export function parseNetworkDeepLink(search: string): NetworkDeepLinkResult {
  const params = new URLSearchParams(
    search.startsWith("?") ? search.slice(1) : search,
  );
  const rawValues = params
    .getAll("network")
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry.length > 0);

  if (rawValues.length === 0) {
    if (params.has("network")) {
      return {
        network: "mainnet",
        explicit: true,
        fellBack: true,
        reason: "invalid",
        warning:
          "Empty network parameter ignored; switched back to Stellar Mainnet.",
      };
    }
    return {
      network: "mainnet",
      explicit: false,
      fellBack: false,
      reason: "ok",
      warning: null,
    };
  }

  const normalizedUnique = Array.from(
    new Set(
      rawValues.flatMap((entry) =>
        entry
          .split(",")
          .map((part) => part.trim())
          .filter(Boolean),
      ),
    ),
  );

  if (normalizedUnique.length > 1) {
    return {
      network: "mainnet",
      explicit: true,
      fellBack: true,
      reason: "mixed",
      warning:
        "Mixed network link refused (cannot combine networks in one view); switched to Stellar Mainnet.",
    };
  }

  const candidate = normalizedUnique[0];
  if (isDashboardNetworkId(candidate)) {
    return {
      network: candidate,
      explicit: true,
      fellBack: false,
      reason: "ok",
      warning: null,
    };
  }

  return {
    network: "mainnet",
    explicit: true,
    fellBack: true,
    reason: "invalid",
    warning: `Unsupported network "${candidate}" in link; switched to Stellar Mainnet.`,
  };
}

export function getNetworkBannerMeta(
  network: DashboardNetworkId,
  source?: string | null,
): {
  visible: boolean;
  badge: string;
  title: string;
  description: string;
  packLabel: string | null;
} {
  if (network === "mainnet") {
    return {
      visible: false,
      badge: "MAINNET",
      title: "Stellar Mainnet",
      description: "Live Stellar Mainnet activity view.",
      packLabel: null,
    };
  }
  const packLabel = source === "fixture" ? "Fixture testnet pack" : null;
  return {
    visible: true,
    badge: "TESTNET",
    title: "Viewing Stellar Testnet data",
    description: packLabel
      ? `${packLabel}: synthetic/testnet preview data. Production mainnet metrics and USD/XLM comparisons do not apply.`
      : "Testnet charts reflect test network activity only. Switch back to Mainnet before reading production ecosystem metrics.",
    packLabel,
  };
}
