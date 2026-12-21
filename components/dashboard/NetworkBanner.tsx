"use client";

import { AlertTriangle } from "lucide-react";
import { useDashboard } from "@/components/dashboard/DashboardProvider";
import {
  FIXTURE_TESTNET_PACK_LABEL,
  isNonMainnetNetwork,
  networkLabel,
} from "@/lib/network";

/**
 * Persistent non-mainnet banner. Text and an icon carry the meaning so the
 * warning is not color-only. The same chrome stays in the layout on mainnet
 * (invisible) so mounting the visible banner does not jump the page.
 */
export function NetworkBanner() {
  const { network, data } = useDashboard();
  const showBanner = isNonMainnetNetwork(network);
  const fixturePack =
    showBanner && (data?.fixture === true || data?.source === "fixture");

  return (
    <div data-testid="network-banner-slot">
      <aside
        role={showBanner ? "status" : undefined}
        aria-live={showBanner ? "polite" : undefined}
        aria-hidden={!showBanner}
        aria-label={showBanner ? `${networkLabel(network)} network` : undefined}
        data-testid={showBanner ? "network-banner" : undefined}
        className={`flex items-start gap-3 border-b px-4 py-3 text-sm ${
          showBanner
            ? "border-amber-700/70 bg-amber-950 text-amber-50"
            : "invisible border-transparent"
        }`}
      >
        <AlertTriangle
          aria-hidden="true"
          className="mt-0.5 h-4 w-4 shrink-0"
        />
        <div className="min-w-0">
          <p className="font-semibold">
            {networkLabel(network)} — charts show{" "}
            {networkLabel(network).toLowerCase()} data, not mainnet
          </p>
          <p className="mt-1 text-xs opacity-90">
            This view stays on {networkLabel(network).toLowerCase()} until you
            switch networks. Mixed-network links are refused.
          </p>
          <p
            data-testid={
              fixturePack ? "fixture-testnet-pack-label" : undefined
            }
            className={`mt-1 text-xs font-medium ${
              fixturePack ? "" : "invisible"
            }`}
          >
            {FIXTURE_TESTNET_PACK_LABEL}
          </p>
        </div>
      </aside>
    </div>
  );
}
