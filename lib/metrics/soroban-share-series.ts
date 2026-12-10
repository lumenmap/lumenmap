import type { TimeseriesBucket } from "@/lib/types";

export interface SorobanShareInputBucket {
  timestamp: string;
  label?: string;
  operations: number;
  transactions?: number;
  sorobanOperations?: number;
  classicOperations?: number;
}

export interface SorobanShareBucketPoint {
  timestamp: string;
  totalOps: number;
  sorobanOps: number;
  classicOps: number;
  sorobanShare: number;
  classicShare: number;
}

export interface SorobanShareSeries {
  points: SorobanShareBucketPoint[];
  sorobanSharePercent: number[];
  classicSharePercent: number[];
  latest: SorobanShareBucketPoint | null;
  accessibleSummary: string;
}

export const SOROBAN_SHARE_SERIES_FIXTURE: (TimeseriesBucket & {
  classicOperations?: number;
})[] = [
  { timestamp: "2026-10-01T00:00:00Z", label: "Oct 01", operations: 1000, transactions: 420, sorobanOperations: 320, classicOperations: 680 },
  { timestamp: "2026-10-02T00:00:00Z", label: "Oct 02", operations: 1200, transactions: 480, sorobanOperations: 420, classicOperations: 780 },
  { timestamp: "2026-10-03T00:00:00Z", label: "Oct 03", operations: 1100, transactions: 450, sorobanOperations: 440, classicOperations: 660 },
  { timestamp: "2026-10-04T00:00:00Z", label: "Oct 04", operations: 1250, transactions: 510, sorobanOperations: 525, classicOperations: 725 },
  { timestamp: "2026-10-05T00:00:00Z", label: "Oct 05", operations: 1400, transactions: 560, sorobanOperations: 630, classicOperations: 770 },
];

export function buildSorobanShareSeries(
  buckets: readonly SorobanShareInputBucket[] | null | undefined,
): SorobanShareSeries {
  if (!Array.isArray(buckets) || buckets.length === 0) {
    return {
      points: [],
      sorobanSharePercent: [],
      classicSharePercent: [],
      latest: null,
      accessibleSummary: "No bucket series available for Soroban vs classic share.",
    };
  }

  const points: SorobanShareBucketPoint[] = buckets.map((bucket) => {
    const rawOps = Number.isFinite(bucket.operations) ? Math.max(0, bucket.operations) : 0;
    const rawSoroban = Number.isFinite(bucket.sorobanOperations)
      ? Math.max(0, Number(bucket.sorobanOperations))
      : 0;
    const clampedSoroban = rawOps > 0 ? Math.min(rawSoroban, rawOps) : 0;
    const rawClassic =
      typeof bucket.classicOperations === "number" && Number.isFinite(bucket.classicOperations)
        ? Math.max(0, Math.min(bucket.classicOperations, rawOps))
        : Math.max(0, rawOps - clampedSoroban);

    const denom = rawOps > 0 ? rawOps : clampedSoroban + rawClassic;
    const sorobanShare = denom > 0 ? (clampedSoroban / denom) * 100 : 0;
    const classicShare = denom > 0 ? Math.max(0, 100 - sorobanShare) : 0;

    return {
      timestamp: bucket.timestamp,
      totalOps: denom,
      sorobanOps: clampedSoroban,
      classicOps: rawClassic,
      sorobanShare,
      classicShare,
    };
  });

  const latest = points[points.length - 1] ?? null;
  const accessibleSummary = latest
    ? `Latest bucket: ${latest.sorobanShare.toFixed(1)}% Soroban (${latest.sorobanOps.toLocaleString("en-US")} ops) vs ${latest.classicShare.toFixed(1)}% classic (${latest.classicOps.toLocaleString("en-US")} ops).`
    : "No bucket series available for Soroban vs classic share.";

  return {
    points,
    sorobanSharePercent: points.map((p) => p.sorobanShare),
    classicSharePercent: points.map((p) => p.classicShare),
    latest,
    accessibleSummary,
  };
}
