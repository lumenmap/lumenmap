"use client";

import { useEffect, useState } from "react";
import { useDashboard } from "@/components/dashboard/DashboardProvider";
import { Skeleton } from "@/components/ui/skeleton";
import { getNowMs } from "@/lib/clock";
import {
  formatAbsoluteUtc,
  formatRelativeTime,
  RELATIVE_TIME_UPDATE_MS,
} from "@/lib/relative-time";

/**
 * Client clock that stays `null` on the server and during the first paint,
 * then ticks on a bounded interval. Skipping `Date.now()` until mount keeps
 * SSR HTML identical to the hydrating client tree.
 */
function useHydratedNowMs(intervalMs: number): number | null {
  const [nowMs, setNowMs] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNowMs(getNowMs());
    tick();
    const id = window.setInterval(tick, intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);

  return nowMs;
}

function FreshnessTime({ iso }: { iso: string }) {
  const nowMs = useHydratedNowMs(RELATIVE_TIME_UPDATE_MS);
  const absolute = formatAbsoluteUtc(iso);
  const relative = nowMs == null ? null : formatRelativeTime(iso, nowMs);
  const visible = relative ?? absolute;
  const tooltip = absolute ? `Data through ${absolute}` : undefined;
  const accessible = [relative, absolute].filter(Boolean).join(", ");

  if (!visible) return null;

  return (
    <time
      dateTime={iso}
      title={tooltip}
      data-testid="freshness-relative-time"
      className="inline-flex min-w-[4.75rem] shrink-0 items-baseline tabular-nums whitespace-nowrap text-zinc-300"
    >
      <span aria-hidden="true">{visible}</span>
      <span className="sr-only">{accessible}</span>
    </time>
  );
}

export function FreshnessIndicator() {
  const { data, isLoading, isError } = useDashboard();
  const isCached = data?.isOfflineCache === true;
  const cachedChip = isCached ? (
    <span
      data-testid="freshness-cached-chip"
      className="inline-flex items-center rounded-full bg-surface-soft px-2 py-0.5 text-[11px] font-medium text-amber-300 border border-border"
    >
      cached
    </span>
  ) : null;

  if (isLoading) {
    return (
      <div className="flex min-w-0 max-w-full flex-col gap-1" aria-busy="true">
        <Skeleton className="h-4 w-64 max-w-full" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <p className="flex min-w-0 max-w-full items-baseline gap-1 text-xs text-zinc-500">
        <span className="min-w-0 truncate">
          Data source:{" "}
          <span className="text-zinc-300">Hubble BigQuery</span>
        </span>
        {cachedChip ? <> · {cachedChip}</> : null}
        {" · "}
        <span className="shrink-0 text-amber-500">Data freshness unavailable</span>
      </p>
    );
  }

  const isFixture = data.source === "fixture" || data.fixture === true;
  const sourceTime = data.sourceTimestamp
    ? new Date(data.sourceTimestamp)
    : null;
  const hasSourceTime =
    sourceTime != null && !Number.isNaN(sourceTime.getTime());
  const periodEnd = new Date(data.end);
  const isBehind = hasSourceTime && periodEnd > sourceTime;

  if (isFixture) {
    return (
      <div className="flex min-w-0 max-w-full flex-col gap-1">
        <p className="flex min-w-0 items-baseline gap-1 text-xs text-amber-400/90">
          <span className="min-w-0 truncate">
            Data source:{" "}
            <span className="text-amber-300">Local fixture data</span>
            {cachedChip ? <> · {cachedChip}</> : null}
            {" · Deterministic data for local development and tests — not Hubble / mainnet"}
          </span>
          {hasSourceTime ? (
            <>
              {" · "}
              <FreshnessTime iso={data.sourceTimestamp} />
            </>
          ) : null}
        </p>
      </div>
    );
  }

  return (
    <div className="flex min-w-0 max-w-full flex-col gap-1">
      <p className="flex min-w-0 items-baseline gap-1 text-xs text-zinc-500">
        <span className="min-w-0 truncate">
          Data source:{" "}
          <span className="text-zinc-300">Hubble BigQuery</span>
          {cachedChip ? <> · {cachedChip}</> : null}
        </span>
        {hasSourceTime ? (
          <>
            {" · "}
            <FreshnessTime iso={data.sourceTimestamp} />
          </>
        ) : (
          <>
            {" · "}
            <span className="shrink-0 text-amber-500">Data freshness unavailable</span>
          </>
        )}
      </p>
      {!data.isPeriodComplete && (
        <p className="text-xs text-amber-400">
          {data.period === "1d"
            ? "Today's data is still being indexed and may be incomplete."
            : "This period is still accumulating data and may be incomplete."}
        </p>
      )}
      {isBehind && (
        <p className="text-xs text-zinc-400">
          Latest available data may be delayed relative to the period end
        </p>
      )}
    </div>
  );
}
