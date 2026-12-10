"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { useDashboard } from "@/components/dashboard/DashboardProvider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  calculateDelta,
  classifyDeltaDirection,
  formatBaselineLabel,
} from "@/lib/comparison";
import { PERIOD_OPTIONS } from "@/lib/periods";
import { formatNumber, formatPercent } from "@/lib/utils";

function signed(value: number): string {
  return `${value > 0 ? "+" : ""}${formatNumber(value)}`;
}

function DeltaBadge({
  baseline,
  primary,
  percentSuffix = false,
}: {
  baseline: number;
  primary: number;
  percentSuffix?: boolean;
}) {
  const delta = calculateDelta(baseline, primary);
  const direction = classifyDeltaDirection(delta.absolute);
  const Icon =
    direction === "up" ? ArrowUp : direction === "down" ? ArrowDown : null;
  const tone =
    direction === "up"
      ? "border-emerald-500/35 bg-emerald-950/35 text-emerald-200"
      : direction === "down"
        ? "border-rose-500/35 bg-rose-950/35 text-rose-200"
        : "border-zinc-700 bg-zinc-900 text-zinc-300";

  const formattedAbs = percentSuffix
    ? `${delta.absolute > 0 ? "+" : ""}${delta.absolute.toFixed(1)} pp`
    : signed(delta.absolute);

  return (
    <span
      className={`mt-1 inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-xs font-medium ${tone}`}
    >
      {Icon ? <Icon className="h-3 w-3 shrink-0" aria-hidden="true" /> : null}
      <span>
        {formattedAbs} ({delta.percent === null ? "n/a" : formatPercent(delta.percent)})
      </span>
      <span className="sr-only">direction:</span>
      <span className="text-[10px] uppercase text-zinc-400">{direction}</span>
    </span>
  );
}

export function ComparisonPanel() {
  const {
    period,
    comparePeriod,
    baseline,
    baselineWarning,
    dismissBaselineWarning,
    data,
    comparisonData,
    comparisonLoading,
    comparisonError,
    metric,
  } = useDashboard();

  const activeBaseline = baseline ?? comparePeriod;

  if (!activeBaseline && baselineWarning) {
    return (
      <div
        role="status"
        data-testid="baseline-validation-warning"
        className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-950/35 px-4 py-2 text-xs text-amber-200"
      >
        <span>{baselineWarning}</span>
        {dismissBaselineWarning ? (
          <button
            type="button"
            className="underline hover:text-white"
            onClick={dismissBaselineWarning}
          >
            Dismiss
          </button>
        ) : null}
      </div>
    );
  }

  if (!activeBaseline) return null;

  const primaryLabel =
    PERIOD_OPTIONS.find((item) => item.value === period)?.label ?? period;
  const baselineLabel = baseline
    ? formatBaselineLabel(period, baseline)
    : (PERIOD_OPTIONS.find((item) => item.value === comparePeriod)?.label ??
        String(comparePeriod));

  if (comparisonLoading)
    return (
      <Card aria-busy="true" data-testid="period-comparison-panel">
        <CardHeader>
          <CardTitle>Period comparison</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-zinc-400">Loading {baselineLabel}…</p>
        </CardContent>
      </Card>
    );
  if (comparisonError || !comparisonData || !data)
    return (
      <Card data-testid="period-comparison-panel">
        <CardHeader>
          <CardTitle>Period comparison</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-amber-400">
            Comparison data is unavailable. The primary dashboard remains
            active.
          </p>
        </CardContent>
      </Card>
    );

  const primaryOps = data.kpis.totalOps.value;
  const baseOps = comparisonData.kpis.totalOps.value;
  const primaryShare = data.kpis.sorobanShare.value;
  const baseShare = comparisonData.kpis.sorobanShare.value;
  const primaryWallets = data.kpis.activeWallets.value;
  const baseWallets = comparisonData.kpis.activeWallets.value;
  const chartKey = metric === "transactions" ? "transactions" : "operations";
  const primaryChart = data.timeseries?.totals[chartKey] ?? 0;
  const baseChart = comparisonData.timeseries?.totals[chartKey] ?? 0;
  const maxChart = Math.max(primaryChart, baseChart, 1);

  return (
    <Card data-testid="period-comparison-panel">
      <CardHeader>
        <CardTitle>Period comparison</CardTitle>
        <p className="text-xs text-zinc-400">
          Primary: {primaryLabel} vs Baseline: {baselineLabel}
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-white/10 p-3">
            <p className="text-xs text-zinc-500">Total operations</p>
            <p className="text-lg text-white">
              {formatNumber(baseOps)} → {formatNumber(primaryOps)}
            </p>
            <DeltaBadge baseline={baseOps} primary={primaryOps} />
          </div>
          <div className="rounded-lg border border-white/10 p-3">
            <p className="text-xs text-zinc-500">Soroban share</p>
            <p className="text-lg text-white">
              {formatPercent(baseShare)} → {formatPercent(primaryShare)}
            </p>
            <DeltaBadge baseline={baseShare} primary={primaryShare} percentSuffix />
          </div>
          <div className="rounded-lg border border-white/10 p-3">
            <p className="text-xs text-zinc-500">Active wallets</p>
            <p className="text-lg text-white">
              {formatNumber(baseWallets)} → {formatNumber(primaryWallets)}
            </p>
            <DeltaBadge baseline={baseWallets} primary={primaryWallets} />
          </div>
        </div>
        <div aria-label={`${chartKey} comparison chart`} className="space-y-3">
          {[
            [`Primary (${primaryLabel})`, primaryChart],
            [`Baseline (${baselineLabel})`, baseChart],
          ].map(([label, rawValue]) => {
            const value = Number(rawValue);
            return (
              <div
                key={String(label)}
                className="grid grid-cols-[10rem_1fr_auto] items-center gap-2 text-xs"
              >
                <span className="truncate text-zinc-400">{label}</span>
                <div className="h-3 rounded bg-zinc-900">
                  <div
                    className="h-3 rounded bg-cyan-500"
                    style={{ width: `${(value / maxChart) * 100}%` }}
                  />
                </div>
                <span className="font-mono text-zinc-200">
                  {formatNumber(value)}
                </span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
