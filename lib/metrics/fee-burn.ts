import type { FeePoint, FeePressure } from "@/lib/network-fee-pressure";
import type { TimeseriesBucket } from "@/lib/types";

export const STROOPS_PER_XLM = 10_000_000;

export type FeeBurnConfidence = "estimated" | "partial" | "unavailable";

export interface FeeBurnEstimate {
  status: "ready" | "partial" | "unavailable";
  confidence: FeeBurnConfidence;
  totalXlm: number | null;
  classicXlm: number | null;
  sorobanXlm: number | null;
  coveredBuckets: number;
  totalBuckets: number;
  sourceLabel: string;
  caveats: string[];
  unavailableReason?: string;
}

function finiteNonNegative(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : null;
}

function alignPointStroops(
  points: FeePoint[] | null | undefined,
): Map<string, number> | null {
  if (!Array.isArray(points) || points.length === 0) return null;
  const map = new Map<string, number>();
  for (const pt of points) {
    const val = finiteNonNegative(pt.stroops);
    if (pt.timestamp && val !== null) {
      map.set(pt.timestamp, val);
    }
  }
  return map.size > 0 ? map : null;
}

/**
 * Estimate XLM fee-burn amounts for a period from observed classic per-op p95
 * fees and Soroban non-refundable resource fee stats without inventing missing columns.
 */
export function estimateXlmFeeBurn(input: {
  feePressure?: FeePressure | null;
  buckets?: readonly TimeseriesBucket[] | null;
}): FeeBurnEstimate {
  const buckets = Array.isArray(input.buckets) ? input.buckets : [];
  const feePressure = input.feePressure;

  if (!feePressure || buckets.length === 0) {
    return {
      status: "unavailable",
      confidence: "unavailable",
      totalXlm: null,
      classicXlm: null,
      sorobanXlm: null,
      coveredBuckets: 0,
      totalBuckets: buckets.length,
      sourceLabel: "Fee stats unavailable",
      caveats: [],
      unavailableReason:
        "Required fee pressure stats or activity buckets are unavailable for this period.",
    };
  }

  const classicMap = alignPointStroops(feePressure.classic);
  const sorobanMap = alignPointStroops(feePressure.soroban);

  if (!classicMap && !sorobanMap) {
    return {
      status: "unavailable",
      confidence: "unavailable",
      totalXlm: null,
      classicXlm: null,
      sorobanXlm: null,
      coveredBuckets: 0,
      totalBuckets: buckets.length,
      sourceLabel:
        feePressure.source === "fixture" ? "Fixture sample" : "Hubble fee stats",
      caveats: [],
      unavailableReason:
        "Neither classic nor Soroban fee stats returned usable rows for this window.",
    };
  }

  let classicStroops = 0;
  let sorobanStroops = 0;
  let classicMatched = 0;
  let sorobanMatched = 0;
  const caveats: string[] = [];

  for (const bucket of buckets) {
    const ops = finiteNonNegative(bucket.operations) ?? 0;
    const sorobanOps = Math.min(
      finiteNonNegative(bucket.sorobanOperations) ?? 0,
      ops,
    );
    const classicOps = Math.max(0, ops - sorobanOps);

    if (classicMap) {
      const rate = classicMap.get(bucket.timestamp);
      if (rate !== undefined && classicOps > 0) {
        classicStroops += rate * classicOps;
        classicMatched += 1;
      }
    }

    if (sorobanMap) {
      const rate = sorobanMap.get(bucket.timestamp);
      if (rate !== undefined) {
        // Approximate transaction count proportionally when per-tx split isn't reported
        const txs = finiteNonNegative(bucket.transactions) ?? 0;
        const sorobanShareRatio = ops > 0 ? sorobanOps / ops : 0;
        const approxSorobanTxs =
          txs > 0 && sorobanOps > 0 ? txs * sorobanShareRatio : sorobanOps;
        if (approxSorobanTxs > 0) {
          sorobanStroops += rate * approxSorobanTxs;
          sorobanMatched += 1;
        }
      }
    }
  }

  const hasClassic = Boolean(classicMap && classicMatched > 0);
  const hasSoroban = Boolean(sorobanMap && sorobanMatched > 0);

  if (!hasClassic && !hasSoroban) {
    return {
      status: "unavailable",
      confidence: "unavailable",
      totalXlm: null,
      classicXlm: null,
      sorobanXlm: null,
      coveredBuckets: 0,
      totalBuckets: buckets.length,
      sourceLabel:
        feePressure.source === "fixture" ? "Fixture sample" : "Hubble fee stats",
      caveats: [],
      unavailableReason:
        "Observed fee series did not overlap any active operation buckets in this period.",
    };
  }

  const classicXlm = hasClassic ? classicStroops / STROOPS_PER_XLM : null;
  const sorobanXlm = hasSoroban ? sorobanStroops / STROOPS_PER_XLM : null;
  const totalXlm = (classicXlm ?? 0) + (sorobanXlm ?? 0);

  if (!hasClassic) {
    caveats.push("Classic per-operation fee column is missing for this view.");
  }
  if (!hasSoroban) {
    caveats.push("Soroban non-refundable resource fee column is unavailable or zero for this view.");
  }
  caveats.push(
    "Classic contribution scales by observed p95 per-operation fee, so actual total paid fees are typically lower than this upper-bound estimate.",
  );

  const partial = !hasClassic || !hasSoroban;

  return {
    status: partial ? "partial" : "ready",
    confidence: partial ? "partial" : "estimated",
    totalXlm,
    classicXlm,
    sorobanXlm,
    coveredBuckets: Math.max(classicMatched, sorobanMatched),
    totalBuckets: buckets.length,
    sourceLabel:
      feePressure.source === "fixture" ? "Fixture sample" : "Hubble fee stats",
    caveats,
  };
}

export function formatXlmAmount(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "Unavailable";
  return `${value.toLocaleString("en-US", {
    minimumFractionDigits: value > 0 && value < 1 ? 4 : 2,
    maximumFractionDigits: value > 0 && value < 1 ? 4 : 2,
  })} XLM`;
}
