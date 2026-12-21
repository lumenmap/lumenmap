import { getBigQueryClient } from "@/lib/hubble/client";
import { isRollupEnabled } from "@/lib/hubble/rollups-config";
import {
  rollupCategoryQuery,
  rollupTransactionCategoryQuery,
  rollupActiveSourceAccountsQuery,
  rollupDailyTimeseriesQuery,
} from "@/lib/hubble/rollup-queries";
import {
  accountQuery, activeContractCountQuery, activeDestinationCountQuery,
  activeSourceAccountsQuery, assetPaymentVolumeQuery, categoryQuery,
  contractQuery, dailyTimeseriesQuery, destinationAccountQuery,
  getAccountQueryTypes, getDestinationQueryTypes, getUsdcPaymentVolumeParams,
  heatmapQuery, hourlyTimeseriesQuery, latestDataTimestampQuery,
  pathPaymentIntermediatesQuery, pathPaymentUsdcAmountQuery,
  pathPaymentXlmAmountQuery, sorobanFunctionContractQuery,
  sorobanFunctionQuery, transactionCategoryQuery, usdcAccountQuery,
  usdcCategoryQuery, usdcPaymentVolumeQuery,
} from "@/lib/hubble/queries";
import { resolvePeriod } from "@/lib/periods";
import type { Period } from "@/lib/types";

const DAY_MS = 86_400_000;
const DEFAULT_SOFT_LIMIT = 5 * 1024 ** 3;
const ESTIMATE_TTL_MS = 15 * 60_000;
const cached = new Map<string, { bytes: number; expires: number }>();

export function rangeDays(period: Period, anchor?: Date): number {
  const { start, end } = resolvePeriod(period, anchor);
  return Math.ceil((end.getTime() - start.getTime() + 1) / DAY_MS);
}

export function requiresActivityEstimate(period: Period): boolean {
  return rangeDays(period) > 7;
}

export function getActivityEstimateSoftLimit(): number {
  const value = Number(process.env.BIGQUERY_CUSTOM_RANGE_SOFT_LIMIT_BYTES);
  return Number.isSafeInteger(value) && value > 0 ? value : DEFAULT_SOFT_LIMIT;
}

export function formatEstimateBytes(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GiB`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(2)} MiB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(2)} KiB`;
  return `${bytes} bytes`;
}

export type DryRun = (query: string, params: Record<string, unknown>) => Promise<number>;

async function bigQueryDryRun(query: string, params: Record<string, unknown>): Promise<number> {
  const client = getBigQueryClient();
  if (!client) throw new Error("BigQuery client is not configured");
  const [job] = await client.createQueryJob({
    query, params, dryRun: true, useLegacySql: false,
  });
  const bytes = Number(job.metadata?.statistics?.totalBytesProcessed);
  if (!Number.isSafeInteger(bytes) || bytes < 0) {
    throw new Error("BigQuery dry run returned an invalid bytes estimate");
  }
  return bytes;
}

/** Estimates the activity query batch; metadata lookup uses result IDs and is excluded. */
export async function estimateActivityBytes(
  period: Period,
  mode: "live" | "fixture",
  anchor?: Date,
  dryRun: DryRun = bigQueryDryRun,
): Promise<number> {
  const { start, end } = resolvePeriod(period, anchor);
  const days = rangeDays(period, anchor);
  if (mode === "fixture") return days * 100 * 1024 ** 2;

  const key = `${period}:${start.toISOString()}:${end.toISOString()}:${isRollupEnabled()}`;
  const hit = cached.get(key);
  if (hit && hit.expires > Date.now()) return hit.bytes;

  const params = { start: start.toISOString(), end: end.toISOString() };
  const usdcParams = { ...params, assets: getUsdcPaymentVolumeParams() };
  const rollups = isRollupEnabled();
  const queries: [string, Record<string, unknown>][] = [
    [assetPaymentVolumeQuery, params],
    [rollups ? rollupCategoryQuery() : categoryQuery, params],
    [rollups ? rollupTransactionCategoryQuery() : transactionCategoryQuery, params],
    [contractQuery, params],
    [accountQuery, { ...params, types: getAccountQueryTypes() }],
    [destinationAccountQuery, { ...params, types: getDestinationQueryTypes() }],
    [sorobanFunctionQuery, params],
    [sorobanFunctionContractQuery, params],
    [rollups ? rollupActiveSourceAccountsQuery() : activeSourceAccountsQuery, params],
    [activeDestinationCountQuery, { ...params, types: getDestinationQueryTypes() }],
    [usdcPaymentVolumeQuery, usdcParams],
    [usdcCategoryQuery, usdcParams],
    [usdcAccountQuery, usdcParams],
    [rollups ? rollupDailyTimeseriesQuery() : (period === "1d" ? hourlyTimeseriesQuery : dailyTimeseriesQuery), params],
    [heatmapQuery, params],
    [pathPaymentXlmAmountQuery, params],
    [pathPaymentUsdcAmountQuery, usdcParams],
    [pathPaymentIntermediatesQuery, params],
    [activeContractCountQuery, params],
    [latestDataTimestampQuery, {}],
  ];
  // A failed dry run must not let the expensive batch execute without a gate.
  const estimates = await Promise.all(queries.map(([query, queryParams]) => dryRun(query, queryParams)));
  const bytes = estimates.reduce((sum, value) => sum + value, 0);
  if (!Number.isSafeInteger(bytes) || bytes < 0) throw new Error("Invalid activity bytes estimate");
  for (const [cachedKey, entry] of cached) {
    if (entry.expires <= Date.now()) cached.delete(cachedKey);
  }
  cached.set(key, { bytes, expires: Date.now() + ESTIMATE_TTL_MS });
  return bytes;
}
