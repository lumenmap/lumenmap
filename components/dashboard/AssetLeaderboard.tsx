"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, HelpCircle } from "lucide-react";
import { useDashboard } from "@/components/dashboard/DashboardProvider";
import { CopyableAddress } from "@/components/dashboard/CopyableAddress";
import { StellarExpertLink } from "@/components/dashboard/StellarExpertLink";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  getAssetFlagBadges,
  rankAssetVolumes,
  sortLeaderboard,
  type LeaderboardResult,
  type LeaderboardSortKey,
} from "@/lib/assets/leaderboard";
import { formatNumber } from "@/lib/utils";

const COLUMNS: { key: LeaderboardSortKey; label: string }[] = [
  { key: "code", label: "Code" },
  { key: "issuer", label: "Issuer / SAC" },
  { key: "volume", label: "Volume" },
  { key: "opCount", label: "Op count" },
  { key: "share", label: "Share" },
];

export function AssetLeaderboardTable({ result }: { result: LeaderboardResult }) {
  const [sort, setSort] = useState<{ key: LeaderboardSortKey; direction: "asc" | "desc" }>({
    key: "volume",
    direction: "desc",
  });
  const rows = useMemo(
    () => (result.status === "ready" ? sortLeaderboard(result.rows, sort.key, sort.direction) : []),
    [result, sort],
  );

  if (result.status === "unavailable") {
    return <p role="status">{result.reason}</p>;
  }

  function choose(key: LeaderboardSortKey) {
    setSort((current) =>
      current.key === key
        ? { key, direction: current.direction === "asc" ? "desc" : "asc" }
        : { key, direction: key === "code" || key === "issuer" ? "asc" : "desc" },
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-zinc-400">
        Volumes are native units and are not converted across assets.
        {result.dropped > 0
          ? ` ${result.dropped} row${result.dropped === 1 ? "" : "s"} omitted because the amount could not be parsed.`
          : ""}{" "}
        <Link
          href="/methodology#asset-flags"
          className="text-stellar underline-offset-2 hover:underline"
        >
          Issuer flag definitions
        </Link>
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] text-left text-sm">
          <thead>
            <tr>
              {COLUMNS.map((column) => (
                <th key={column.key} aria-sort={sort.key === column.key ? (sort.direction === "asc" ? "ascending" : "descending") : "none"}>
                  <button type="button" className="font-semibold text-zinc-300" onClick={() => choose(column.key)}>
                    {column.label}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const badges = getAssetFlagBadges(row.flags);
              return (
                <tr key={`${row.code}:${row.issuer ?? "native"}`} className="border-t border-white/10">
                  <td className="py-2 pr-3 font-semibold text-white">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span>{row.code}</span>
                      {badges.map((badge) => {
                        const Icon = badge.id === "authRequired" ? HelpCircle : AlertTriangle;
                        const badgeClass =
                          badge.id === "authRequired"
                            ? "border-amber-400/35 bg-amber-400/10 text-amber-200"
                            : "border-rose-400/35 bg-rose-400/10 text-rose-200";
                        return (
                          <Link
                            key={badge.id}
                            href={badge.methodologyHref}
                            title={`${badge.label}: ${badge.description}`}
                            aria-label={`${row.code} ${badge.label}: ${badge.description}`}
                            data-testid={`asset-flag-${badge.id}`}
                            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-medium leading-tight ${badgeClass}`}
                          >
                            <Icon className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                            <span>{badge.label}</span>
                          </Link>
                        );
                      })}
                    </div>
                  </td>
                  <td className="py-2 pr-3">
                    {row.issuer ? (
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] uppercase text-zinc-500">{row.kind}</span>
                        <CopyableAddress address={row.issuer} type={row.kind === "sac" ? "contract" : "account"} />
                        <StellarExpertLink address={row.issuer} type={row.kind === "sac" ? "contract" : "account"} />
                      </span>
                    ) : (
                      <span>native</span>
                    )}
                  </td>
                  <td className="py-2 pr-3 font-mono">{formatNumber(row.volume)}</td>
                  <td className="py-2 pr-3 font-mono">{formatNumber(row.opCount)}</td>
                  <td className="py-2 font-mono">{(row.share * 100).toFixed(1)}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AssetLeaderboard() {
  const { data, isError } = useDashboard();
  if (isError && !data) {
    return (
      <Card role="alert">
        <CardHeader><CardTitle>Asset volume leaderboard</CardTitle></CardHeader>
        <CardContent><p role="status">Asset volume rows are unavailable.</p></CardContent>
      </Card>
    );
  }
  const result = rankAssetVolumes(data?.assetVolumes ?? null);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Asset volume leaderboard</CardTitle>
      </CardHeader>
      <CardContent>
        <AssetLeaderboardTable result={result} />
      </CardContent>
    </Card>
  );
}
