"use client";

import { useMemo } from "react";
import { BarChart3 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useDashboard } from "@/components/dashboard/DashboardProvider";
import {
  ActivityRetryButton,
  ActivityUnavailableNote,
} from "@/components/dashboard/ActivityErrorState";
import {
  computeWeekdayWeekendComparison,
  type WeekdayWeekendSummary,
} from "@/lib/metrics/weekday-weekend";
import { formatNumber } from "@/lib/utils";

export interface WeekdayWeekendComparisonViewProps {
  summary: WeekdayWeekendSummary;
  unit?: "operations" | "transactions";
}

export function WeekdayWeekendComparisonView({
  summary,
  unit = "operations",
}: WeekdayWeekendComparisonViewProps) {
  const isTx = unit === "transactions";
  const weekdayTotal = isTx ? summary.weekdayTransactions : summary.weekdayOperations;
  const weekendTotal = isTx ? summary.weekendTransactions : summary.weekendOperations;
  const combinedTotal = isTx ? summary.totalTransactions : summary.totalOperations;
  const weekdayShare = isTx ? summary.weekdayShareTxPct : summary.weekdayShareOpsPct;
  const weekendShare = isTx ? summary.weekendShareTxPct : summary.weekendShareOpsPct;
  const weekdayAvg = isTx ? summary.weekdayAvgDailyTx : summary.weekdayAvgDailyOps;
  const weekendAvg = isTx ? summary.weekendAvgDailyTx : summary.weekendAvgDailyOps;
  const maxBar = Math.max(weekdayTotal, weekendTotal, 1);

  return (
    <Card
      className="min-w-0 border-zinc-800 bg-zinc-900/50 backdrop-blur-sm"
      data-testid="weekday-weekend-panel"
    >
      <CardHeader className="space-y-1.5 pb-3">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-white sm:text-lg">
            <BarChart3 className="h-5 w-5 shrink-0 text-cyan-400" />
            Weekday vs. weekend activity
          </CardTitle>
          <a
            href="/methodology#weekday-weekend"
            className="text-xs text-cyan-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-sm"
          >
            UTC day methodology
          </a>
        </div>
        <p className="text-xs text-zinc-400">
          UTC 00:00–23:59 day boundaries comparing Monday–Friday against Saturday–Sunday {unit}.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {summary.isShortPeriod && summary.coverageNote ? (
          <div
            role="note"
            data-testid="weekday-weekend-coverage-note"
            className="rounded-lg border border-amber-800/70 bg-amber-950/40 px-3 py-2 text-xs text-amber-100"
          >
            {summary.coverageNote}
          </div>
        ) : null}

        {combinedTotal === 0 ? (
          <p
            data-testid="weekday-weekend-empty"
            className="text-sm text-zinc-400"
          >
            No {unit} recorded across UTC weekdays or weekends for this period.
          </p>
        ) : (
          <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              {
                id: "weekday",
                label: "Weekdays (Mon–Fri UTC)",
                total: weekdayTotal,
                share: weekdayShare,
                days: summary.weekdayDays,
                avg: weekdayAvg,
                barClass: "bg-cyan-400",
              },
              {
                id: "weekend",
                label: "Weekends (Sat–Sun UTC)",
                total: weekendTotal,
                share: weekendShare,
                days: summary.weekendDays,
                avg: weekendAvg,
                barClass: "bg-indigo-400",
              },
            ].map((item) => (
              <div
                key={item.id}
                data-testid={`weekday-weekend-card-${item.id}`}
                className="min-w-0 space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-3"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-300">{item.label}</span>
                  <span
                    data-testid={`weekday-weekend-share-${item.id}`}
                    className="text-xs font-semibold text-cyan-300"
                  >
                    {item.share.toFixed(1)}%
                  </span>
                </div>
                <div
                  data-testid={`weekday-weekend-total-${item.id}`}
                  className="text-lg font-semibold text-white"
                >
                  {formatNumber(item.total)}{" "}
                  <span className="text-xs font-normal text-zinc-400">{unit}</span>
                </div>
                <div
                  className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-800"
                  aria-hidden="true"
                >
                  <div
                    className={`h-full rounded-full ${item.barClass}`}
                    style={{ width: `${Math.max(2, Math.round((item.total / maxBar) * 100))}%` }}
                  />
                </div>
                <p className="text-[11px] text-zinc-400">
                  {item.days} UTC {item.days === 1 ? "day" : "days"} ·{" "}
                  {item.days > 0 ? `${formatNumber(item.avg)} avg/day` : "0 days in window"}
                </p>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function WeekdayWeekendComparison() {
  const { data, isLoading, isError, metric } = useDashboard();
  const unit = metric === "transactions" ? "transactions" : "operations";

  const summary = useMemo(() => {
    if (!data) return null;
    return computeWeekdayWeekendComparison({
      start: data.start,
      end: data.end,
      timeseries: data.timeseries,
      heatmap: data.heatmap,
    });
  }, [data]);

  if (isError && !data) {
    return (
      <Card role="alert" data-testid="weekday-weekend-error">
        <CardHeader>
          <CardTitle>Weekday vs. weekend activity</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <ActivityUnavailableNote />
          <ActivityRetryButton testId="weekday-weekend-retry" className="shrink-0" />
        </CardContent>
      </Card>
    );
  }

  if (isLoading || !summary) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-56" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-28 w-full" />
        </CardContent>
      </Card>
    );
  }

  return <WeekdayWeekendComparisonView summary={summary} unit={unit} />;
}
