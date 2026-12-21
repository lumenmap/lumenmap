"use client";

import { useDashboard } from "@/components/dashboard/DashboardProvider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { AccountLifecycle } from "@/lib/types";

export function AccountLifecyclePanelView({ counts }: { counts?: AccountLifecycle }) {
  const entries = [
    { key: "created", label: "Create-account operations", value: counts?.created },
    { key: "merged", label: "Account-merge operations", value: counts?.merged },
  ] as const;
  const missing = entries.some((entry) => entry.value == null);

  return (
    <Card role="region" aria-labelledby="account-lifecycle-title" data-testid="account-lifecycle-panel">
      <CardHeader>
        <CardTitle id="account-lifecycle-title">Account lifecycle operations</CardTitle>
        <p className="text-xs text-zinc-400">Selected period · operation counts</p>
      </CardHeader>
      <CardContent>
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {entries.map((entry) => (
            <div key={entry.key} className="min-w-0 rounded-lg border border-white/10 p-3">
              <dt className="text-sm text-zinc-300">{entry.label}</dt>
              <dd className="mt-1 text-2xl font-semibold tabular-nums text-white" data-testid={`account-lifecycle-${entry.key}`}>
                {entry.value == null ? "Unavailable" : entry.value.toLocaleString("en-US")}
              </dd>
            </div>
          ))}
        </dl>
        {missing && (
          <p className="mt-3 text-xs text-amber-300">
            Missing operation subtype data; unavailable counts are not treated as zero.
          </p>
        )}
        <p className="mt-3 text-xs leading-relaxed text-zinc-400">
          Counts use the exact <code>create_account</code> and <code>account_merge</code> operation types.
          They count operations, not unique accounts or net account growth. See the{" "}
          <a href="/methodology#account-lifecycle-operations" className="text-stellar-light underline hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stellar">
            methodology
          </a>.
        </p>
      </CardContent>
    </Card>
  );
}

export function AccountLifecyclePanel() {
  const { data, isLoading } = useDashboard();
  if (isLoading && !data) return null;
  return <AccountLifecyclePanelView counts={data?.accountLifecycle} />;
}
