"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useDashboard } from "@/components/dashboard/DashboardProvider";
import type { FeePressure } from "@/lib/network-fee-pressure";
import { estimateXlmFeeBurn, formatXlmAmount } from "@/lib/metrics/fee-burn";
import type { TimeseriesBucket } from "@/lib/types";

export function FeeBurnPanelView({
  feePressure,
  buckets,
}: {
  feePressure?: FeePressure | null;
  buckets: readonly TimeseriesBucket[];
}) {
  const estimate = estimateXlmFeeBurn({ feePressure, buckets });

  const badgeLabel =
    estimate.confidence === "estimated"
      ? "Estimated"
      : estimate.confidence === "partial"
        ? "Partial inputs"
        : "Unavailable";

  const badgeClass =
    estimate.confidence === "estimated"
      ? "border-cyan-400/35 bg-cyan-400/10 text-cyan-200"
      : estimate.confidence === "partial"
        ? "border-amber-400/35 bg-amber-400/10 text-amber-200"
        : "border-zinc-700 bg-zinc-900 text-zinc-400";

  return (
    <Card data-testid="xlm-fee-burn-panel">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 space-y-0">
        <div>
          <CardTitle>XLM fee-burn estimate</CardTitle>
          <p className="text-xs text-zinc-400">
            {estimate.sourceLabel} · {estimate.coveredBuckets}/{estimate.totalBuckets} buckets aligned
          </p>
        </div>
        <span
          data-testid="fee-burn-confidence-badge"
          className={`inline-flex items-center rounded border px-2 py-0.5 text-[11px] font-medium ${badgeClass}`}
        >
          {badgeLabel}
        </span>
      </CardHeader>
      <CardContent className="space-y-4">
        {estimate.status === "unavailable" ? (
          <p data-testid="fee-burn-unavailable" className="text-sm text-zinc-400">
            {estimate.unavailableReason}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-white/10 bg-white/5 p-3">
              <p className="text-xs text-zinc-400">Estimated total burned</p>
              <p data-testid="fee-burn-total" className="mt-1 font-mono text-lg font-semibold text-white">
                {formatXlmAmount(estimate.totalXlm)}
              </p>
            </div>
            <div className="rounded-lg border border-white/10 bg-white/5 p-3">
              <p className="text-xs text-zinc-400">Classic fee component</p>
              <p data-testid="fee-burn-classic" className="mt-1 font-mono text-sm font-medium text-cyan-300">
                {formatXlmAmount(estimate.classicXlm)}
              </p>
            </div>
            <div className="rounded-lg border border-white/10 bg-white/5 p-3">
              <p className="text-xs text-zinc-400">Soroban non-refundable fees</p>
              <p data-testid="fee-burn-soroban" className="mt-1 font-mono text-sm font-medium text-amber-300">
                {formatXlmAmount(estimate.sorobanXlm)}
              </p>
            </div>
          </div>
        )}

        {estimate.caveats.length > 0 && (
          <ul className="list-disc space-y-1 pl-4 text-xs text-zinc-400">
            {estimate.caveats.map((caveat) => (
              <li key={caveat}>{caveat}</li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-500">
          <a href="#network-fee-pressure" className="text-stellar-light underline hover:text-white">
            View network fee pressure series
          </a>
          <Link href="/methodology#fee-burn-estimate" className="text-stellar-light underline hover:text-white">
            Fee-burn methodology
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

export function FeeBurnPanel() {
  const { period, network, data } = useDashboard();
  const query = useQuery<FeePressure>({
    queryKey: ["network-fee-pressure", period, network],
    queryFn: async () => {
      const response = await fetch(`/api/network-fee-pressure?period=${period}&network=${network}`);
      if (!response.ok) throw new Error("Fee pressure unavailable");
      return response.json();
    },
    retry: false,
  });

  if (query.isError) {
    return (
      <FeeBurnPanelView
        feePressure={null}
        buckets={data?.timeseries?.buckets ?? []}
      />
    );
  }
  if (!query.data) return null;

  return (
    <FeeBurnPanelView
      feePressure={query.data}
      buckets={data?.timeseries?.buckets ?? []}
    />
  );
}
