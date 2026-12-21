"use client";

import { Activity, ArrowDown, Boxes, Layers, Wallet, Zap } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useDashboard } from "@/components/dashboard/DashboardProvider";
import { Sparkline } from "@/components/dashboard/Sparkline";
import {
  ActivityRetryButton,
  ActivityUnavailableNote,
} from "@/components/dashboard/ActivityErrorState";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { MetricInfo } from "@/components/metrics/MetricInfo";
import { classifyFreshness } from "@/lib/freshness";
import {
  DEFAULT_KPI_PINS,
  KPI_PIN_LABELS,
  availableKpiPins,
  isDefaultKpiPins,
  moveKpiPin,
  readKpiPinsFromStorage,
  resolveKpiPins,
  toggleKpiPin,
  visibleKpiPins,
  writeKpiPinsToSearch,
  writeKpiPinsToStorage,
  type KpiPinAvailability,
  type KpiPinId,
} from "@/lib/kpi-pins";
import {
  METRIC_DEFINITIONS,
  type KpiMetricId,
} from "@/lib/metrics/definitions";
import type { ActivityVisualizationResponse } from "@/lib/types";
import { formatNumber, formatPercent } from "@/lib/utils";

const STRIP_GRID =
  "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4 xl:grid-cols-6";

type CardModel = {
  id: KpiPinId;
  title: string;
  testId: string;
  icon: typeof Activity;
  metricId?: KpiMetricId;
  value: string | number | null;
  format: (value: never) => string;
  sparkline?: number[];
};

function pinAvailability(
  data: ActivityVisualizationResponse | undefined,
): KpiPinAvailability {
  return {
    tx: data?.timeseries?.totals?.transactions != null,
    volume: Boolean(data?.assetVolumes && data.assetVolumes.length > 0),
  };
}

function nativeVolumeAmount(
  data: ActivityVisualizationResponse,
): number | null {
  const rows = data.assetVolumes ?? [];
  if (rows.length === 0) return null;
  const native = rows.find(
    (row) => row.asset.type === "native" || row.asset.code === "XLM",
  );
  const amount = Number((native ?? rows[0]).amount);
  return Number.isFinite(amount) ? amount : null;
}

function persistPins(pins: KpiPinId[]): void {
  writeKpiPinsToStorage(pins);
  if (typeof window === "undefined") return;
  const nextSearch = writeKpiPinsToSearch(window.location.search, pins);
  if (nextSearch !== window.location.search) {
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${nextSearch}`,
    );
  }
}

function kpiNumericValue(
  kpi: { value?: number | null } | null | undefined,
): number | null {
  if (kpi == null || kpi.value == null) return null;
  return kpi.value;
}

export function KpiCards() {
  const { data, isLoading, isError } = useDashboard();
  const freshnessState = classifyFreshness(data?.sourceTimestamp);
  const [pins, setPins] = useState<KpiPinId[]>([...DEFAULT_KPI_PINS]);
  const [customizing, setCustomizing] = useState(false);

  useEffect(() => {
    setPins(
      resolveKpiPins({
        search: window.location.search,
        stored: readKpiPinsFromStorage(),
      }),
    );
  }, []);

  const availability = pinAvailability(data);
  const shownPins = useMemo(
    () => visibleKpiPins(pins, availability),
    [pins, availability],
  );
  const catalog = useMemo(
    () => availableKpiPins(availability),
    [availability],
  );

  function applyPins(next: KpiPinId[]) {
    setPins(next);
    persistPins(next);
  }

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

  const toolbar = (
    <KpiPinToolbar
      customizing={customizing}
      catalog={catalog}
      pins={pins}
      shownPins={shownPins}
      onToggleCustomizing={() => setCustomizing((open) => !open)}
      onTogglePin={(id) => applyPins(toggleKpiPin(pins, id))}
      onReset={() => applyPins([...DEFAULT_KPI_PINS])}
    />
  );

  if (isLoading || !data) {
    return (
      <div className="min-w-0" data-testid="kpi-strip">
        {toolbar}
        <div className={STRIP_GRID} aria-busy="true">
          {shownPins.map((id) => (
            <Card key={id}>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <div className="min-w-0 flex-1 space-y-1">
                  <Skeleton className="h-4 w-24 max-w-full" />
                  <Skeleton className="h-4 w-16 max-w-full sm:hidden" />
                </div>
                <Skeleton className="h-4 w-4 shrink-0 rounded-full" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-32 max-w-full" />
                {id === "ops" || id === "sorobanShare" ? (
                  <Sparkline loading />
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  const buckets = data.timeseries?.buckets ?? [];
  const series: Partial<Record<KpiPinId, number[]>> = {
    ops: buckets.map((bucket) => bucket.operations),
    tx: buckets.map((bucket) => bucket.transactions),
    sorobanShare: buckets.map((bucket) =>
      bucket.operations > 0
        ? ((bucket.sorobanOperations ?? 0) / bucket.operations) * 100
        : 0,
    ),
  };

  const cards = shownPins.map((id) => buildCardModel(id, data, series[id]));

  return (
    <div className="min-w-0" data-testid="kpi-strip">
      {toolbar}
      <div className={STRIP_GRID}>
        {cards.map((card, index) => {
          const Icon = card.icon;
          const definition = card.metricId
            ? METRIC_DEFINITIONS[card.metricId]
            : null;
          return (
            <Card key={card.id} className="min-w-0">
              <CardHeader className="flex-row items-start justify-between gap-2 space-y-0">
                <div className="flex min-w-0 items-center gap-1.5">
                  <CardTitle className="truncate">{card.title}</CardTitle>
                  {definition ? <MetricInfo metric={definition} /> : null}
                </div>
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-surface-accent" />
              </CardHeader>
              <CardContent>
                <p
                  data-testid={card.testId}
                  className="text-2xl font-semibold text-text-primary"
                >
                  {card.value == null
                    ? "Unavailable"
                    : card.format(card.value as never)}
                </p>
                {freshnessState === "stale" ? (
                  <p className="mt-0.5 text-xs font-medium text-amber-400">
                    (stale)
                  </p>
                ) : null}
                {definition?.sparkline &&
                card.sparkline &&
                card.sparkline.length > 1 ? (
                  <Sparkline
                    data={card.sparkline}
                    label={`${card.title} trend`}
                  />
                ) : null}
                {customizing ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label={`Move ${card.title} earlier`}
                      disabled={index === 0}
                      onClick={() => applyPins(moveKpiPin(pins, card.id, -1))}
                    >
                      Earlier
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label={`Move ${card.title} later`}
                      disabled={index === cards.length - 1}
                      onClick={() => applyPins(moveKpiPin(pins, card.id, 1))}
                    >
                      Later
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`Unpin ${card.title}`}
                      onClick={() => applyPins(toggleKpiPin(pins, card.id))}
                    >
                      Unpin
                    </Button>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function KpiPinToolbar({
  customizing,
  catalog,
  pins,
  shownPins,
  onToggleCustomizing,
  onTogglePin,
  onReset,
}: {
  customizing: boolean;
  catalog: KpiPinId[];
  pins: KpiPinId[];
  shownPins: KpiPinId[];
  onToggleCustomizing: () => void;
  onTogglePin: (id: KpiPinId) => void;
  onReset: () => void;
}) {
  return (
    <div className="mb-3 flex min-w-0 flex-col gap-2">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-text-secondary">Headline KPIs</p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-expanded={customizing}
            aria-controls="kpi-pin-catalog"
            data-testid="kpi-customize"
            onClick={onToggleCustomizing}
          >
            {customizing ? "Done" : "Customize KPIs"}
          </Button>
          {customizing && !isDefaultKpiPins(pins) ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              data-testid="kpi-reset-pins"
              onClick={onReset}
            >
              Reset defaults
            </Button>
          ) : null}
        </div>
      </div>
      {customizing ? (
        <div
          id="kpi-pin-catalog"
          role="group"
          aria-label="Pin or unpin KPI cards"
          className="flex min-w-0 flex-wrap gap-2"
        >
          {catalog.map((id) => {
            const pinned = shownPins.includes(id);
            return (
              <Button
                key={id}
                type="button"
                variant={pinned ? "default" : "outline"}
                size="sm"
                aria-pressed={pinned}
                data-testid={`kpi-pin-${id}`}
                onClick={() => onTogglePin(id)}
              >
                {pinned ? "Pinned" : "Pin"} {KPI_PIN_LABELS[id]}
              </Button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function buildCardModel(
  id: KpiPinId,
  data: ActivityVisualizationResponse,
  sparkline?: number[],
): CardModel {
  if (id === "ops") {
    return metricCard(
      "ops",
      "totalOps",
      Activity,
      kpiNumericValue(data.kpis.totalOps),
      (value) => formatNumber(value),
      sparkline,
    );
  }
  if (id === "tx") {
    return {
      id,
      title: KPI_PIN_LABELS.tx,
      testId: "kpi-value-tx",
      icon: Activity,
      value: data.timeseries?.totals?.transactions ?? null,
      format: (value: number) => formatNumber(value),
      sparkline,
    };
  }
  if (id === "volume") {
    const amount = nativeVolumeAmount(data);
    return {
      id,
      title: KPI_PIN_LABELS.volume,
      testId: "kpi-value-volume",
      icon: Layers,
      value: amount,
      format: (value: number) => `${formatNumber(value)} XLM`,
    };
  }
  if (id === "sorobanShare") {
    return metricCard(
      "sorobanShare",
      "sorobanShare",
      Zap,
      kpiNumericValue(data.kpis.sorobanShare),
      (value) => formatPercent(value),
      sparkline,
    );
  }
  if (id === "topCategory") {
    return metricCard(
      "topCategory",
      "topCategory",
      Layers,
      data.kpis.topCategory ?? null,
      (value) => value,
    );
  }
  if (id === "activeContracts") {
    return metricCard(
      "activeContracts",
      "activeContracts",
      Boxes,
      kpiNumericValue(data.kpis.activeContracts),
      (value) => formatNumber(value),
    );
  }
  if (id === "activeWallets") {
    return metricCard(
      "activeWallets",
      "activeWallets",
      Wallet,
      kpiNumericValue(data.kpis.activeWallets),
      (value) => formatNumber(value),
    );
  }
  return metricCard(
    "activeDestinationAccounts",
    "activeDestinationAccounts",
    ArrowDown,
    kpiNumericValue(data.kpis.activeDestinationAccounts),
    (value) => formatNumber(value),
  );
}

function metricCard(
  id: KpiPinId,
  metricId: KpiMetricId,
  icon: typeof Activity,
  value: string | number | null,
  format: (value: never) => string,
  sparkline?: number[],
): CardModel {
  return {
    id,
    title: METRIC_DEFINITIONS[metricId].title,
    testId: `kpi-value-${metricId}`,
    icon,
    metricId,
    value,
    format,
    sparkline,
  };
}
