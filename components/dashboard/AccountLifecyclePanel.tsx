"use client";

import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useDashboard } from "@/components/dashboard/DashboardProvider";
import {
  buildAccountLifecycleSpotlight,
  extractAccountLifecycleRowsFromTreemap,
  type AccountLifecycleSpotlight,
} from "@/lib/metrics/account-lifecycle";
import {
  ACCOUNT_LIFECYCLE_FIXTURE_BUCKETS,
  ACCOUNT_LIFECYCLE_FIXTURE_ROWS,
} from "@/lib/metrics/account-lifecycle-fixture";
import { formatExactNumber } from "@/lib/utils";

export function AccountLifecyclePanelView({
  result,
  isFixtureSample = false,
}: {
  result: AccountLifecycleSpotlight;
  isFixtureSample?: boolean;
}) {
  if (result.status === "unavailable") {
    return (
      <Card data-testid="account-lifecycle-panel">
        <CardHeader>
          <CardTitle>Account lifecycle spotlight</CardTitle>
        </CardHeader>
        <CardContent>
          <p role="status" data-testid="account-lifecycle-unavailable" className="text-sm text-zinc-400">
            {result.reason}
          </p>
        </CardContent>
      </Card>
    );
  }

  const peak = Math.max(
    1,
    ...result.buckets.flatMap((bucket) => [bucket.create, bucket.merge]),
  );

  return (
    <Card data-testid="account-lifecycle-panel">
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 space-y-0">
        <div>
          <CardTitle>Account lifecycle spotlight</CardTitle>
          <p className="text-xs text-zinc-400">
            {isFixtureSample ? "Fixture sample · " : ""}
            Create-account growth vs account-merge consolidation
          </p>
        </div>
        <span className="rounded border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-xs text-zinc-200">
          Net: {result.netDelta >= 0 ? "+" : ""}
          {formatExactNumber(result.netDelta)}
        </span>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-emerald-500/25 bg-emerald-950/20 p-3">
            <p className="text-xs font-medium text-emerald-300">
              Account growth (`create_account`)
            </p>
            <p data-testid="lifecycle-create-count" className="mt-1 font-mono text-lg font-semibold text-white">
              {formatExactNumber(result.createCount)} ops
            </p>
          </div>
          <div className="rounded-lg border border-amber-500/25 bg-amber-950/20 p-3">
            <p className="text-xs font-medium text-amber-300">
              Account consolidation (`account_merge`)
            </p>
            <p data-testid="lifecycle-merge-count" className="mt-1 font-mono text-lg font-semibold text-white">
              {formatExactNumber(result.mergeCount)} ops
            </p>
          </div>
        </div>

        {result.missingSubtypes.length > 0 && (
          <p role="status" data-testid="lifecycle-partial-warning" className="text-xs text-amber-300">
            Subtype missing in current payload: {result.missingSubtypes.join(", ")} (count treated as 0).
          </p>
        )}

        {result.buckets.length > 0 && (
          <ul className="space-y-2" aria-label="Account create vs merge daily series">
            {result.buckets.map((bucket) => (
              <li
                key={bucket.bucket}
                className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3"
              >
                <span className="w-24 shrink-0 font-mono text-xs text-zinc-400">
                  {bucket.bucket}
                </span>
                <div className="flex flex-1 flex-col gap-1">
                  <div className="h-2 overflow-hidden rounded bg-white/5" aria-hidden="true">
                    <div
                      className="h-full bg-emerald-400/80"
                      style={{ width: `${Math.round((bucket.create / peak) * 100)}%` }}
                    />
                  </div>
                  <div className="h-2 overflow-hidden rounded bg-white/5" aria-hidden="true">
                    <div
                      className="h-full bg-amber-400/80"
                      style={{ width: `${Math.round((bucket.merge / peak) * 100)}%` }}
                    />
                  </div>
                </div>
                <span className="w-40 shrink-0 font-mono text-[11px] text-zinc-300">
                  +{formatExactNumber(bucket.create)} create / -{formatExactNumber(bucket.merge)} merge
                </span>
              </li>
            ))}
          </ul>
        )}

        <p className="text-xs text-zinc-500">
          Tracks Stellar `create_account` and `account_merge` operations separated from broad Payments counts.{" "}
          <Link href="/methodology#account-lifecycle" className="text-stellar-light underline hover:text-white">
            Classification methodology
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export function AccountLifecyclePanel() {
  const { data } = useDashboard();
  const isFixture = data?.source === "fixture" || data?.fixture === true;
  const extracted = extractAccountLifecycleRowsFromTreemap(data?.treemaps?.events);
  const rows = extracted ?? (isFixture ? ACCOUNT_LIFECYCLE_FIXTURE_ROWS : null);
  const buckets = isFixture ? ACCOUNT_LIFECYCLE_FIXTURE_BUCKETS : undefined;
  const result = buildAccountLifecycleSpotlight(rows, buckets);
  return <AccountLifecyclePanelView result={result} isFixtureSample={isFixture && !extracted} />;
}
