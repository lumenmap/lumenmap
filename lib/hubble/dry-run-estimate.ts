import { isFixtureMode } from "@/lib/data-source";
import { getBigQueryClient, hasBigQueryCredentials } from "@/lib/hubble/client";
import { getMaxBytesBilledLimit } from "@/lib/hubble/config";
import { resolveHubbleDataset } from "@/lib/network";

export const HEAVY_CUSTOM_RANGE_DAYS = 14;
/** Synthetic ~100 MB/day estimate used by fixture mode so >14d ranges exercise the 1 GB soft-warn gate. */
export const FIXTURE_BYTES_PER_DAY = 100 * 1_048_576;

export interface CustomRangeDryRunEstimate {
  heavyRange: boolean;
  requiresConfirm: boolean;
  spanDays: number;
  estimatedBytes: number | null;
  softLimitBytes: number;
  source: "threshold" | "fixture" | "bigquery_dry_run" | "unavailable";
  warning: string | null;
}

export type DryRunRunner = (input: {
  startIso: string;
  endIso: string;
  dataset: string;
}) => Promise<number | null>;

export function formatBytesHuman(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes >= 1_073_741_824) {
    return `${(bytes / 1_073_741_824).toFixed(2)} GB`;
  }
  if (bytes >= 1_048_576) {
    return `${(bytes / 1_048_576).toFixed(1)} MB`;
  }
  if (bytes >= 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${Math.round(bytes)} B`;
}

async function runBigQueryDryRun(input: {
  startIso: string;
  endIso: string;
  dataset: string;
}): Promise<number | null> {
  if (!hasBigQueryCredentials() || !input.dataset) return null;
  const client = getBigQueryClient();
  if (!client) return null;

  const [job] = await client.createQueryJob({
    query: `
      SELECT type_string, COUNT(*) AS op_count
      FROM \`${input.dataset}.enriched_history_operations\`
      WHERE closed_at >= TIMESTAMP(@start) AND closed_at < TIMESTAMP(@end)
      GROUP BY type_string
    `,
    params: { start: input.startIso, end: input.endIso },
    dryRun: true,
    useLegacySql: false,
  });

  const raw = (
    job as { metadata?: { statistics?: { query?: { totalBytesProcessed?: string } } } }
  )?.metadata?.statistics?.query?.totalBytesProcessed;
  const parsed = raw !== undefined ? Number(raw) : Number.NaN;
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

export async function estimateCustomRangeDryRun(input: {
  start: Date;
  end: Date;
  softLimitBytes?: number;
  heavyThresholdDays?: number;
  dryRunRunner?: DryRunRunner;
  env?: NodeJS.ProcessEnv | Record<string, string | undefined>;
}): Promise<CustomRangeDryRunEstimate> {
  const thresholdDays = input.heavyThresholdDays ?? HEAVY_CUSTOM_RANGE_DAYS;
  const softLimitBytes =
    typeof input.softLimitBytes === "number" && input.softLimitBytes > 0
      ? input.softLimitBytes
      : getMaxBytesBilledLimit();

  const spanDays = Math.max(
    1,
    Math.ceil((input.end.getTime() - input.start.getTime()) / 86_400_000),
  );

  if (spanDays <= thresholdDays) {
    return {
      heavyRange: false,
      requiresConfirm: false,
      spanDays,
      estimatedBytes: 0,
      softLimitBytes,
      source: "threshold",
      warning: null,
    };
  }

  let estimatedBytes: number | null = null;
  let source: CustomRangeDryRunEstimate["source"] = "unavailable";

  if (input.dryRunRunner) {
    try {
      estimatedBytes = await input.dryRunRunner({
        startIso: input.start.toISOString(),
        endIso: input.end.toISOString(),
        dataset: resolveHubbleDataset(),
      });
      source = estimatedBytes !== null ? "bigquery_dry_run" : "unavailable";
    } catch {
      estimatedBytes = null;
      source = "unavailable";
    }
  } else if (isFixtureMode(input.env)) {
    estimatedBytes = spanDays * FIXTURE_BYTES_PER_DAY;
    source = "fixture";
  } else {
    try {
      estimatedBytes = await runBigQueryDryRun({
        startIso: input.start.toISOString(),
        endIso: input.end.toISOString(),
        dataset: resolveHubbleDataset(),
      });
      source = estimatedBytes !== null ? "bigquery_dry_run" : "unavailable";
    } catch {
      estimatedBytes = null;
      source = "unavailable";
    }
  }

  const requiresConfirm =
    estimatedBytes !== null && estimatedBytes > softLimitBytes;

  const warning = requiresConfirm && estimatedBytes !== null
    ? `Estimated BigQuery scan (${formatBytesHuman(estimatedBytes)}) exceeds the configured soft limit (${formatBytesHuman(softLimitBytes)}) for this ${spanDays}-day custom range. Confirm to run anyway or cancel to narrow your dates.`
    : null;

  return {
    heavyRange: true,
    requiresConfirm,
    spanDays,
    estimatedBytes,
    softLimitBytes,
    source,
    warning,
  };
}
