import { PUBLIC_VALIDATION_ERROR } from "@/lib/schemas/validate-activity-response";

/** Runtime 400 body for an unsupported activity `period`. */
export const invalidPeriodExample = {
  code: "INVALID_PERIOD",
  message: "Unsupported activity period.",
  supported: ["1d", "7d", "30d", "month"],
} as const;

export const invalidNetworkExample = {
  code: "INVALID_NETWORK",
  message: "Unsupported network. Use mainnet or testnet.",
  supported: ["mainnet", "testnet"],
} as const;

export const invalidFlowPeriodExample = {
  code: "INVALID_PERIOD",
  message: "Unsupported flow period.",
} as const;

export const invalidAccountExample = {
  code: "INVALID_ACCOUNT",
  message: "Enter a Stellar account address.",
} as const;

export const invalidGranularityExample = {
  code: "INVALID_GRANULARITY",
  message: "Unsupported timeseries granularity.",
} as const;

export const invalidDataSourceExample = {
  code: "INVALID_DATA_SOURCE",
  message:
    'Unknown LUMENMAP_DATA_SOURCE="warehouse". Use "live" (default) or "fixture".',
} as const;

export const limitExceededExample = {
  code: "LIMIT_EXCEEDED",
  message:
    "Query scan budget exceeded. Please narrow the time range or filters to reduce data usage.",
} as const;

/** Runtime 429 body from `rateLimitExceededResponse`. */
export const rateLimitExceededExample = {
  code: "RATE_LIMITED",
  message: "Too many requests. Please retry after the suggested delay.",
  retryAfterSeconds: 12,
} as const;

export const internalErrorExample = {
  code: "INTERNAL_ERROR",
  message: "An unexpected error occurred. Please try again later.",
} as const;

export const flowInternalErrorExample = {
  code: "INTERNAL_ERROR",
  message: "Failed to load flow data.",
} as const;

export const activityValidationErrorExample = {
  error: PUBLIC_VALIDATION_ERROR,
} as const;

export const protocolHealthValidationErrorExample = {
  code: "INTERNAL_ERROR",
  message: "Protocol health response failed validation",
} as const;

export const credentialsMissingExample = {
  code: "CREDENTIALS_MISSING",
  message: "BigQuery credentials are not configured.",
} as const;

export const upstreamQueryFailedExample = {
  code: "UPSTREAM_QUERY_FAILED",
  message: "Failed to query upstream data source. Please try again later.",
} as const;

/**
 * HTTP 200 activity payload after optional queries soft-fail.
 * Destination KPI is unavailable (`null`), liquidity subtypes are marked
 * `available: false`, and optional series may be omitted. Required KPIs remain.
 */
export const activityPartialSoftFailExample = {
  period: "1d",
  start: "2026-07-28T00:00:00.000Z",
  end: "2026-07-28T23:59:59.999Z",
  source: "hubble",
  sourceTimestamp: "2026-07-29T00:00:00.000Z",
  isPeriodComplete: true,
  kpis: {
    totalOps: { kind: "operations", unit: "ops", value: 100 },
    sorobanShare: { kind: "share", unit: "percent", value: 40 },
    topCategory: "Payments",
    activeContracts: { kind: "entity_count", unit: "count", value: 0 },
    activeWallets: { kind: "entity_count", unit: "count", value: 10 },
    activeDestinationAccounts: {
      kind: "entity_count",
      unit: "count",
      value: null,
    },
  },
  treemaps: {
    events: {
      name: "Network Activity",
      metric: "operation_count",
      unit: { kind: "count", subject: "operation" },
      value: 100,
      children: [],
    },
  },
  metricProvenance: {},
  liquidityFlow: {
    pathPaymentCount: 0,
    dexOperationCount: 0,
    liquidityPoolOperationCount: 0,
    pathPaymentAmounts: {
      xlmAmount: null,
      usdcAmount: null,
    },
    intermediateAssets: [],
    intermediateAssetsAvailable: false,
    split: {
      rows: [
        {
          bucket: "manage_offer",
          label: "Manage offers",
          opCount: 0,
          share: 0,
          subtypes: [
            {
              type: "create_passive_sell_offer",
              opCount: 0,
              available: false,
            },
          ],
        },
      ],
      totalOpCount: 0,
      presentSubtypes: [],
      missingSubtypes: ["create_passive_sell_offer"],
    },
  },
} as const;

/** HTTP 200 protocol-health payload when TVL is missing and dropped from the score. */
export const protocolHealthPartialSoftFailExample = {
  period: "1d",
  start: "2026-07-28T00:00:00.000Z",
  end: "2026-07-28T23:59:59.999Z",
  source: "hubble",
  sourceTimestamp: "2026-07-29T00:00:00.000Z",
  isPeriodComplete: true,
  displayLimit: 6,
  methodology: {
    version: "1.0.0",
    href: "/methodology#protocol-health",
    weights: { ops: 0.35, wallets: 0.25, volume: 0.25, tvl: 0.15 },
    missingInput: "drop-and-renormalize",
  },
  protocols: [
    {
      protocol: "MintX",
      rank: 5,
      score: 11.6,
      components: {
        ops: {
          id: "ops",
          weight: 0.35,
          status: "available",
          value: 30000,
          unit: "operations",
          score: 4.3,
        },
        wallets: {
          id: "wallets",
          weight: 0.25,
          status: "available",
          value: 2,
          unit: "entities",
          score: 33.3,
        },
        volume: {
          id: "volume",
          weight: 0.25,
          status: "available",
          value: 4000,
          unit: "XLM",
          score: 0,
        },
        tvl: {
          id: "tvl",
          weight: 0.15,
          status: "unavailable",
          value: null,
          unit: "USD",
          score: null,
        },
      },
      timeseries: [5, 12, 9, 15],
      detail: {
        context: "entity",
        href: "/?metric=ops&view=actors&q=MintX",
        entityId: "GBZVELEQD3WBN3R3VAG64HVBDOZ76ZL6QPLSFGKWPFED33Q3234NSLVR",
      },
    },
  ],
} as const;

export const healthDegradedExample = {
  status: "degraded",
  timestamp: "2026-07-29T00:00:00.000Z",
  checks: {
    bigquery: {
      status: "degraded",
      latencyMs: 12,
      message: "BigQuery credentials are not configured",
    },
    dataFiles: { status: "ok", latencyMs: 1 },
    cache: { status: "ok", latencyMs: 0 },
  },
} as const;

export const healthUnavailableExample = {
  status: "unavailable",
  timestamp: "2026-07-29T00:00:00.000Z",
  checks: {
    bigquery: {
      status: "unavailable",
      latencyMs: 8,
      message: "BigQuery ping failed",
    },
    dataFiles: { status: "ok", latencyMs: 1 },
    cache: { status: "ok", latencyMs: 0 },
  },
} as const;
