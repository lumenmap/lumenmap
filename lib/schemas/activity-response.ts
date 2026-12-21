import { z } from "zod";
import { isValidPeriod } from "@/lib/periods";

export const finiteNumberSchema = z.number().finite();

export const decimalStringSchema = z
  .string()
  .min(1)
  .refine((value) => Number.isFinite(Number(value)), {
    message: "Invalid decimal string",
  });

export const isoTimestampSchema = z.string().datetime({ offset: true });

export const periodSchema = z.enum(["1d", "7d", "30d", "month"]);
const activityPeriodSchema = z.string().refine(isValidPeriod, "Invalid activity period");

export const dataSourceSchema = z.enum(["hubble", "fixture"]);

export const countUnitSchema = z.object({
  kind: z.literal("count"),
  subject: z.enum(["operation", "transaction"]),
});

export const assetUnitSchema = z.object({
  kind: z.literal("asset"),
  asset: z.discriminatedUnion("type", [
    z.object({
      type: z.literal("native"),
      code: z.literal("XLM"),
    }),
    z.object({
      type: z.literal("issued"),
      code: z.string().min(1),
      issuer: z.string().min(1),
    }),
  ]),
});

export const operationsMetricSchema = z.object({
  kind: z.literal("operations"),
  unit: z.literal("ops"),
  value: finiteNumberSchema,
});

export const shareMetricSchema = z.object({
  kind: z.literal("share"),
  unit: z.literal("percent"),
  value: finiteNumberSchema,
});

export const entityCountMetricSchema = z.object({
  kind: z.literal("entity_count"),
  unit: z.literal("count"),
  value: finiteNumberSchema,
});

export const activityKpisSchema = z.object({
  totalOps: operationsMetricSchema,
  sorobanShare: shareMetricSchema,
  topCategory: z.string().min(1),
  activeContracts: entityCountMetricSchema,
  activeWallets: entityCountMetricSchema,
  activeDestinationAccounts: entityCountMetricSchema
    .extend({ value: finiteNumberSchema.nullable().optional() })
    .nullable()
    .optional(),
});

export const treemapNodeTypeSchema = z.enum([
  "root",
  "category",
  "entity",
  "contract",
  "account",
  "protocol",
]);

export const treemapNodeMetaSchema = z.object({
  type: treemapNodeTypeSchema,
  id: z.string().optional(),
  category: z.string().optional(),
  protocol: z.string().optional(),
  share: finiteNumberSchema.optional(),
  opCount: finiteNumberSchema.optional(),
  txnCount: finiteNumberSchema.optional(),
  xlmVolume: finiteNumberSchema.optional(),
  usdcVolume: finiteNumberSchema.optional(),
  tvlUsd: finiteNumberSchema.optional(),
  snapshotTime: z.string().optional(),
  adapterStatus: z.string().optional(),
  adapterStatusLabel: z.string().optional(),
  childCount: finiteNumberSchema.optional(),
  eventType: z.string().optional(),
});

type CountTreemapNode = {
  id?: string;
  name: string;
  value?: number;
  color?: string;
  children?: CountTreemapNode[];
  meta?: z.infer<typeof treemapNodeMetaSchema>;
};

type AssetTreemapNode = {
  id?: string;
  name: string;
  value?: string;
  color?: string;
  children?: AssetTreemapNode[];
  meta?: z.infer<typeof treemapNodeMetaSchema>;
};

function withLeafValueRule<T extends CountTreemapNode | AssetTreemapNode>(
  schema: z.ZodType<T>,
) {
  return schema.superRefine((node, ctx) => {
    const hasChildren =
      Array.isArray(node.children) && node.children.length > 0;
    const hasValue = node.value !== undefined;

    if (!hasChildren && !hasValue) {
      ctx.addIssue({
        code: "custom",
        message:
          "Treemap leaf node must have a finite value when it has no children",
        path: ["value"],
      });
    }
  });
}

export const countTreemapNodeSchema: z.ZodType<CountTreemapNode> = z.lazy(() =>
  withLeafValueRule(
    z.object({
      id: z.string().optional(),
      name: z.string().min(1),
      value: finiteNumberSchema.optional(),
      color: z.string().optional(),
      children: z.array(countTreemapNodeSchema).optional(),
      meta: treemapNodeMetaSchema.optional(),
    }),
  ),
);

export const assetTreemapNodeSchema: z.ZodType<AssetTreemapNode> = z.lazy(() =>
  withLeafValueRule(
    z.object({
      id: z.string().optional(),
      name: z.string().min(1),
      value: decimalStringSchema.optional(),
      color: z.string().optional(),
      children: z.array(assetTreemapNodeSchema).optional(),
      meta: treemapNodeMetaSchema.optional(),
    }),
  ),
);

export const operationTreemapSchema = z.intersection(
  countTreemapNodeSchema,
  z.object({
    metric: z.literal("operation_count"),
    unit: countUnitSchema.refine((unit) => unit.subject === "operation", {
      message: 'Operation treemap must use count unit subject "operation"',
    }),
  }),
);

export const transactionTreemapSchema = z.intersection(
  countTreemapNodeSchema,
  z.object({
    metric: z.literal("transaction_count"),
    unit: countUnitSchema.refine((unit) => unit.subject === "transaction", {
      message: 'Transaction treemap must use count unit subject "transaction"',
    }),
  }),
);

export const assetVolumeTreemapSchema = z.intersection(
  assetTreemapNodeSchema,
  z.object({
    metric: z.literal("asset_volume"),
    unit: assetUnitSchema,
  }),
);

export const tvlTreemapSchema = z.intersection(
  assetTreemapNodeSchema,
  z.object({
    metric: z.literal("tvl"),
    unit: assetUnitSchema,
  }),
);

const methodologySchema = z.object({
  id: z.string().min(1),
  version: z.string().min(1),
  href: z.string().min(1),
});

const sourceDetailsSchema = z.object({
  provider: z.literal("hubble"),
  dataset: z.string().min(1),
  tables: z.array(z.string().min(1)).min(1),
});

const coverageConstraintSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("time_bounds"),
    semantics: z.literal("inclusive"),
    startField: z.literal("start"),
    endField: z.literal("end"),
  }),
  z.object({
    kind: z.literal("partial_period"),
    completenessField: z.literal("isPeriodComplete"),
  }),
  z.object({
    kind: z.literal("source_lag"),
    watermarkField: z.literal("sourceTimestamp"),
  }),
  z.object({
    kind: z.literal("top_n"),
    appliesTo: z.enum([
      "account_children",
      "contract_children",
      "soroban_function_children",
      "contracts_per_function",
    ]),
    limit: finiteNumberSchema,
    partitionBy: z.enum(["type_string", "function_name"]).optional(),
  }),
  z.object({
    kind: z.literal("filter"),
    field: z.literal("asset_type"),
    operator: z.literal("equals"),
    value: z.literal("native"),
  }),
]);

const operationMetricProvenanceSchema = z.object({
  metric: z.literal("operation_count"),
  methodology: methodologySchema.extend({
    id: z.literal("operations"),
  }),
  source: sourceDetailsSchema,
  aggregation: z.object({
    kind: z.literal("count"),
    function: z.literal("COUNT(*)"),
    granularity: z.literal("selected_period"),
    dimensions: z.array(z.string()).min(1),
  }),
  coverage: z.object({
    network: z.enum(["stellar_mainnet", "stellar_testnet"]),
    constraints: z.array(coverageConstraintSchema).min(1),
  }),
});

const assetVolumeMetricProvenanceSchema = z.object({
  metric: z.literal("asset_volume"),
  methodology: methodologySchema.extend({
    id: z.literal("payment-volume"),
  }),
  source: sourceDetailsSchema,
  aggregation: z.object({
    kind: z.literal("sum"),
    field: z.literal("amount"),
    granularity: z.literal("selected_period"),
    dimensions: z.array(z.string()).min(1),
  }),
  coverage: z.object({
    network: z.enum(["stellar_mainnet", "stellar_testnet"]),
    constraints: z.array(coverageConstraintSchema).min(1),
  }),
});

const transactionCountMetricProvenanceSchema = z.object({
  metric: z.literal("transaction_count"),
  methodology: methodologySchema.extend({
    id: z.literal("transactions"),
  }),
  source: sourceDetailsSchema,
  aggregation: z.object({
    kind: z.literal("count_distinct"),
    field: z.literal("transaction_hash"),
    granularity: z.literal("selected_period"),
    dimensions: z.array(z.string()),
  }),
  coverage: z.object({
    network: z.enum(["stellar_mainnet", "stellar_testnet"]),
    constraints: z.array(coverageConstraintSchema).min(1),
  }),
});

export const activityMetricProvenanceSchema = z.object({
  operation_count: operationMetricProvenanceSchema,
  transaction_count: transactionCountMetricProvenanceSchema,
  asset_volume: assetVolumeMetricProvenanceSchema,
});

const timeseriesBucketSchema = z.object({
  timestamp: z.string(),
  label: z.string(),
  transactions: z.number(),
  operations: z.number(),
  sorobanOperations: z.number().nonnegative().optional(),
  isPartial: z.boolean().optional(),
});

const activityTimeseriesSchema = z.object({
  granularity: z.enum(["hour", "day"]),
  buckets: z.array(timeseriesBucketSchema),
  totals: z.object({
    transactions: z.number(),
    operations: z.number(),
  }),
});

const heatmapBucketSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  hourOfDay: z.number().int().min(0).max(23),
  transactions: z.number().nonnegative(),
  operations: z.number().nonnegative(),
});

const activityHeatmapSchema = z.object({
  buckets: z.array(heatmapBucketSchema),
});

const assetPaymentVolumeSchema = z.object({
  asset: z.discriminatedUnion("type", [
    z.object({ type: z.literal("native"), code: z.literal("XLM") }),
    z.object({
      type: z.literal("issued"),
      code: z.string().min(1),
      issuer: z.string().min(1),
    }),
  ]),
  amount: z
    .string()
    .refine((value) => Number.isFinite(Number(value)) && Number(value) >= 0),
  opCount: z.number().int().nonnegative(),
  issuerFlags: z.object({
    authRequired: z.boolean().optional(),
    clawbackEnabled: z.boolean().optional(),
  }).optional(),
});

const protocolBarSchema = z.object({
  protocol: z.string(),
  opCount: z.number(),
  share: z.number(),
  rank: z.number(),
  entityCount: z.number(),
});

const protocolSummarySchema = z.object({
  bars: z.array(protocolBarSchema),
  totalOps: z.number(),
  labeledOps: z.number(),
  coverage: z.number(),
  unknownCount: z.number(),
});

const classicDefiAccountRowSchema = z.object({
  accountId: z.string(),
  ops: z.number(),
  scopeShare: z.number(),
  byType: z.array(
    z.object({ type_string: z.string(), ops: z.number() }),
  ),
});

const classicDefiBreakdownSchema = z.object({
  scope: z.enum(["liquidity_pools", "claimable_balances"]),
  totalOps: z.number(),
  rows: z.array(classicDefiAccountRowSchema),
  distinctAccounts: z.number(),
  truncated: z.boolean(),
});

const classicDefiBreakdownsSchema = z.object({
  liquidityPools: classicDefiBreakdownSchema,
  claimableBalances: classicDefiBreakdownSchema,
});

const liquidityFlowSubtypeShareSchema = z.object({
  type: z.string(),
  opCount: z.number(),
  available: z.boolean(),
});

const liquidityFlowSplitRowSchema = z.object({
  bucket: z.enum(["manage_offer", "path_payment", "related"]),
  label: z.string(),
  opCount: z.number(),
  share: z.number(),
  subtypes: z.array(liquidityFlowSubtypeShareSchema),
});

const liquidityFlowSplitSchema = z.object({
  rows: z.array(liquidityFlowSplitRowSchema),
  totalOpCount: z.number(),
  presentSubtypes: z.array(z.string()),
  missingSubtypes: z.array(z.string()),
});

const liquidityFlowSummarySchema = z.object({
  pathPaymentCount: z.number(),
  dexOperationCount: z.number(),
  liquidityPoolOperationCount: z.number(),
  pathPaymentAmounts: z
    .object({
      xlmAmount: z.string().nullable(),
      usdcAmount: z.string().nullable(),
    })
    .nullable(),
  intermediateAssets: z.array(
    z.object({
      code: z.string(),
      issuer: z.string().optional(),
      routeAppearances: z.number(),
    }),
  ),
  intermediateAssetsAvailable: z.boolean(),
  split: liquidityFlowSplitSchema,
});

export const activityResponseSchema = z.object({
  period: activityPeriodSchema,
  start: isoTimestampSchema,
  end: isoTimestampSchema,
  source: dataSourceSchema,
  sourceTimestamp: isoTimestampSchema,
  isPeriodComplete: z.boolean(),
  kpis: activityKpisSchema,
  treemaps: z.object({
    events: operationTreemapSchema,
    actors: operationTreemapSchema,
    txn_events: transactionTreemapSchema,
    txn_actors: transactionTreemapSchema,
    xlm_events: assetVolumeTreemapSchema,
    xlm_actors: assetVolumeTreemapSchema,
    usdc_events: assetVolumeTreemapSchema,
    usdc_actors: assetVolumeTreemapSchema,
    protocol_tvl: tvlTreemapSchema,
  }),
  metricProvenance: activityMetricProvenanceSchema,
  protocols: protocolSummarySchema.optional(),
  timeseries: activityTimeseriesSchema.optional(),
  heatmap: activityHeatmapSchema.optional(),
  assetVolumes: z.array(assetPaymentVolumeSchema).optional(),
  classicDeFi: classicDefiBreakdownsSchema.optional(),
  liquidityFlow: liquidityFlowSummarySchema.optional(),
  accountLifecycle: z.object({
    created: z.number().nonnegative().nullable(),
    merged: z.number().nonnegative().nullable(),
  }).optional(),
  fixture: z.boolean().optional(),
});

export type ActivityResponse = z.infer<typeof activityResponseSchema>;
export type ActivityKpis = z.infer<typeof activityKpisSchema>;
