"use client";

import { AlertTriangle, X } from "lucide-react";
import { useDashboard } from "@/components/dashboard/DashboardProvider";
import { Button } from "@/components/ui/button";
import { getNetworkBannerMeta } from "@/lib/network";

export interface NetworkBannerProps {
  /** Reserve vertical container space so toggling testnet never causes layout jumps. */
  reserveSlot?: boolean;
}

/**
 * Persistent non-color-only banner when non-mainnet network mode is active,
 * plus an explicit fallback toast when a deep link carried invalid/mixed network params.
 */
export function NetworkBanner({ reserveSlot = true }: NetworkBannerProps = {}) {
  const { network, setNetwork, networkWarning, dismissNetworkWarning, data } =
    useDashboard();
  const meta = getNetworkBannerMeta(network, data?.source);

  const hasContent = meta.visible || Boolean(networkWarning);

  return (
    <div
      data-testid="network-banner-slot"
      className={reserveSlot ? "min-h-[3.25rem] flex flex-col justify-center gap-2" : "flex flex-col gap-2"}
    >
      {meta.visible ? (
        <div
          role="region"
          aria-label="Active Stellar network warning"
          data-testid="network-banner-testnet"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/40 bg-amber-950/40 px-4 py-2.5 text-sm text-amber-100"
        >
          <div className="flex min-w-0 items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-300"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded border border-amber-400/50 bg-amber-400/15 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-200">
                  {meta.badge}
                </span>
                <span className="font-medium text-amber-50">{meta.title}</span>
                {meta.packLabel ? (
                  <span
                    data-testid="network-banner-fixture-pack"
                    className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[11px] text-amber-200"
                  >
                    {meta.packLabel}
                  </span>
                ) : null}
              </div>
              <p className="text-xs text-amber-200/90">{meta.description}</p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setNetwork("mainnet")}
            data-testid="network-banner-switch-mainnet"
            className="shrink-0 border-amber-400/50 text-amber-50 hover:bg-amber-900/50"
          >
            Switch to Mainnet
          </Button>
        </div>
      ) : null}

      {networkWarning ? (
        <div
          role="status"
          aria-live="polite"
          data-testid="network-fallback-toast"
          className="flex items-center justify-between gap-3 rounded-lg border border-amber-500/35 bg-surface-soft px-4 py-2 text-xs text-amber-200"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-hidden="true" />
            <span>{networkWarning}</span>
          </span>
          {dismissNetworkWarning ? (
            <button
              type="button"
              aria-label="Dismiss network notice"
              onClick={dismissNetworkWarning}
              data-testid="network-fallback-dismiss"
              className="rounded p-1 text-text-muted hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stellar"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : null}

      {!hasContent && reserveSlot ? (
        <p className="sr-only" aria-live="polite">
          Viewing Stellar Mainnet data
        </p>
      ) : null}
    </div>
  );
}
