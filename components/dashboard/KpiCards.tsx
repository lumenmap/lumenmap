"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import {
  Activity,
  ArrowDown,
  Boxes,
  Check,
  ChevronRight,
  Layers,
  RefreshCw,
  Wallet,
  Zap,
} from "lucide-react";
import { useDashboard } from "@/components/dashboard/DashboardProvider";
import { Sparkline } from "@/components/dashboard/Sparkline";
import {
  ActivityRetryButton,
  ActivityUnavailableNote,
} from "@/components/dashboard/ActivityErrorState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { MetricInfo } from "@/components/metrics/MetricInfo";
import { classifyFreshness } from "@/lib/freshness";
import {
  DEFAULT_KPI_ORDER,
  KPI_PINS_URL_PARAM,
  loadKpiPins,
  moveKpiPin,
  saveKpiPins,
  serializeKpiPinsParam,
  toggleKpiPin,
} from "@/lib/kpi-pins";
import {
  METRIC_DEFINITIONS,
  type KpiMetricId,
} from "@/lib/metrics/definitions";
import { formatNumber, formatPercent } from "@/lib/utils";

const KPI_CONFIG = [
  {
    key: "totalOps" as const satisfies KpiMetricId,
    icon: Activity,
    format: (value: number) => formatNumber(value),
  },
  {
    key: "sorobanShare" as const satisfies KpiMetricId,
    icon: Zap,
    format: (value: number) => formatPercent(value),
  },
  {
    key: "topCategory" as const satisfies KpiMetricId,
    icon: Layers,
    format: (value: string) => value,
  },
  {
    key: "activeContracts" as const satisfies KpiMetricId,
    icon: Boxes,
    format: (value: number) => formatNumber(value),
  },
  {
    key: "activeWallets" as const satisfies KpiMetricId,
    icon: Wallet,
    format: (value: number) => formatNumber(value),
  },
  {
    key: "activeDestinationAccounts" as const satisfies KpiMetricId,
    icon: ArrowDown,
    format: (value: number) => formatNumber(value),
  },
];

const KPI_PINS_CHANGE_EVENT = "lumenmap:kpi-pins-change";
const SERVER_KPI_SNAPSHOT = JSON.stringify(DEFAULT_KPI_ORDER);

function subscribeKpiPins(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => onStoreChange();
  window.addEventListener("storage", handler);
  window.addEventListener("popstate", handler);
  window.addEventListener(KPI_PINS_CHANGE_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener("popstate", handler);
    window.removeEventListener(KPI_PINS_CHANGE_EVENT, handler);
  };
}

function getClientKpiSnapshot(): string {
  return JSON.stringify(
    loadKpiPins({
      search: window.location.search,
      storage: window.localStorage,
    }),
  );
}

export function KpiCards() {
  const { data, isLoading, isError } = useDashboard();
  const freshnessState = classifyFreshness(data?.sourceTimestamp);
  const pinsJson = useSyncExternalStore(
    subscribeKpiPins,
    getClientKpiSnapshot,
    () => SERVER_KPI_SNAPSHOT,
  );
  const pinnedIds = useMemo(
    () => loadKpiPins({ storage: { getItem: () => pinsJson } }),
    [pinsJson],
  );
  const [customizing, setCustomizing] = useState(false);

  const configByKey = useMemo(
    () => new Map(KPI_CONFIG.map((item) => [item.key, item])),
    [],
  );

  const visibleConfigs = useMemo(
    () =>
      pinnedIds
        .map((id) => configByKey.get(id))
        .filter((item): item is (typeof KPI_CONFIG)[number] => Boolean(item)),
    [configByKey, pinnedIds],
  );

  const updatePins = (next: KpiMetricId[], syncUrl = false) => {
    if (typeof window === "undefined") return;
    saveKpiPins(next, window.localStorage);
    if (syncUrl) {
      const url = new URL(window.location.href);
      if (next.join(",") === DEFAULT_KPI_ORDER.join(",")) {
        url.searchParams.delete(KPI_PINS_URL_PARAM);
      } else {
        url.searchParams.set(KPI_PINS_URL_PARAM, serializeKpiPinsParam(next));
      }
      window.history.replaceState({}, "", url.toString());
    }
    window.dispatchEvent(new Event(KPI_PINS_CHANGE_EVENT));
  };

  // A failed shared activity request must read as an explicit error, not as
  // permanent skeletons that hide why the KPIs are missing.
  if (isError && !data) {
    return (
      <div
        role="alert"
        data-testid="kpi-error"
        className="flex flex-col gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-5 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="space-y-1">
          <p className="text-sm font-medium text-red-100">
            KPI cards unavailable
          </p>
          <ActivityUnavailableNote />
        </div>
        <ActivityRetryButton testId="kpi-retry" className="shrink-0" />
      </div>
    );
  }

  if (isLoading || !data) {
    return (
      <div
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4 xl:grid-cols-6"
        aria-busy="true"
      >
        {KPI_CONFIG.map((item) => (
          <Card key={item.key}>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div className="min-w-0 flex-1 space-y-1">
                <Skeleton className="h-4 w-24 max-w-full" />
                <Skeleton className="h-4 w-16 max-w-full sm:hidden" />
              </div>
              <Skeleton className="h-4 w-4 shrink-0 rounded-full" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-8 w-32 max-w-full" />
              {METRIC_DEFINITIONS[item.key].sparkline ? (
                <Sparkline loading />
              ) : null}
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }
  const buckets = data.timeseries?.buckets ?? [];
  const series: Partial<Record<KpiMetricId, number[]>> = {
    totalOps: buckets.map((bucket) => bucket.operations),
    sorobanShare: buckets.map((bucket) =>
      bucket.operations > 0
        ? ((bucket.sorobanOperations ?? 0) / bucket.operations) * 100
        : 0,
    ),
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-text-muted">
          Showing {visibleConfigs.length} of {KPI_CONFIG.length} KPIs
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="kpi-customize-toggle"
            aria-expanded={customizing}
            onClick={() => setCustomizing((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-md border border-border-subtle bg-surface-elevated px-2.5 py-1 text-xs font-medium text-text-secondary transition-colors hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            Customize KPIs
          </button>
        </div>
      </div>

      {customizing ? (
        <div
          role="region"
          aria-label="Customize pinned KPI cards"
          data-testid="kpi-customize-panel"
          className="rounded-xl border border-border-subtle bg-surface-elevated/60 p-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-medium text-text-secondary">
              Pin, unpin, or reorder KPI cards (empty selection restores defaults)
            </p>
            <button
              type="button"
              data-testid="kpi-reset-defaults"
              onClick={() => updatePins([...DEFAULT_KPI_ORDER], true)}
              className="inline-flex items-center gap-1 rounded border border-border-subtle px-2 py-1 text-xs text-text-secondary hover:text-text-primary"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              Reset defaults
            </button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {KPI_CONFIG.map((item) => {
              const title = METRIC_DEFINITIONS[item.key].title;
              const pinIndex = pinnedIds.indexOf(item.key);
              const isPinned = pinIndex !== -1;
              return (
                <div
                  key={item.key}
                  className="flex items-center gap-1 rounded-lg border border-border-subtle bg-surface-primary px-2 py-1 text-xs"
                >
                  <button
                    type="button"
                    data-testid={`kpi-pin-${item.key}`}
                    aria-pressed={isPinned}
                    onClick={() => updatePins(toggleKpiPin(pinnedIds, item.key), true)}
                    className={`inline-flex items-center gap-1 font-medium ${
                      isPinned ? "text-text-primary" : "text-text-muted"
                    }`}
                  >
                    <Check
                      className={`h-3 w-3 ${isPinned ? "opacity-100" : "opacity-30"}`}
                      aria-hidden="true"
                    />
                    {title}
                  </button>
                  {isPinned ? (
                    <>
                      <button
                        type="button"
                        data-testid={`kpi-move-left-${item.key}`}
                        aria-label={`Move ${title} left`}
                        disabled={pinIndex === 0}
                        onClick={() => updatePins(moveKpiPin(pinnedIds, item.key, -1), true)}
                        className="rounded p-0.5 text-text-muted hover:text-text-primary disabled:opacity-30"
                      >
                        <ChevronRight className="h-3 w-3 rotate-180" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        data-testid={`kpi-move-right-${item.key}`}
                        aria-label={`Move ${title} right`}
                        disabled={pinIndex === pinnedIds.length - 1}
                        onClick={() => updatePins(moveKpiPin(pinnedIds, item.key, 1), true)}
                        className="rounded p-0.5 text-text-muted hover:text-text-primary disabled:opacity-30"
                      >
                        <ChevronRight className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4 xl:grid-cols-6">
        {visibleConfigs.map((item) => {
          const Icon = item.icon;
          const definition = METRIC_DEFINITIONS[item.key];
          const kpi = data.kpis[item.key];
          const value = typeof kpi === "string" ? kpi : kpi?.value;
          const points = series[item.key];
          return (
            <Card key={item.key} data-testid={`kpi-card-${item.key}`}>
              <CardHeader className="flex-row items-start justify-between gap-2 space-y-0">
                <div className="flex min-w-0 items-center gap-1.5">
                  <CardTitle>{definition.title}</CardTitle>
                  <MetricInfo metric={definition} />
                </div>
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-surface-accent" />
              </CardHeader>
              <CardContent>
                <p
                  data-testid={`kpi-value-${item.key}`}
                  className="text-2xl font-semibold text-text-primary"
                >
                  {value == null ? "Unavailable" : item.format(value as never)}
                </p>
                {freshnessState === "stale" ? (
                  <p className="mt-0.5 text-xs font-medium text-amber-400">
                    (stale)
                  </p>
                ) : null}
                {definition.sparkline && points && points.length > 1 ? (
                  <Sparkline data={points} label={`${definition.title} trend`} />
                ) : null}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
