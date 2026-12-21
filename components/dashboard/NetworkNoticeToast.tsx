"use client";

import { useDashboard } from "@/components/dashboard/DashboardProvider";

/** Dismissible toast for invalid or mixed network deep links. */
export function NetworkNoticeToast() {
  const { networkNotice, clearNetworkNotice } = useDashboard();
  if (!networkNotice) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="network-notice-toast"
      className="fixed bottom-4 right-4 z-50 max-w-sm rounded-lg border border-amber-700/70 bg-amber-950 px-4 py-3 text-sm text-amber-50 shadow-lg"
    >
      <p>{networkNotice}</p>
      <button
        type="button"
        className="mt-2 text-xs font-medium underline underline-offset-2"
        onClick={clearNetworkNotice}
      >
        Dismiss network notice
      </button>
    </div>
  );
}
