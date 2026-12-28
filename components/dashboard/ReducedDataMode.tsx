"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { ReducedDataSource } from "@/lib/reduced-data";

/**
 * Header control for reduced-data mode (issue #702). A pressed toggle button:
 * the accessible name stays constant and `aria-pressed` carries the state.
 */
export function ReducedDataToggle({
  reduced,
  onChange,
}: {
  reduced: boolean;
  onChange: (reduced: boolean) => void;
}) {
  return (
    <Button
      type="button"
      variant={reduced ? "default" : "outline"}
      size="sm"
      aria-pressed={reduced}
      data-testid="reduced-data-toggle"
      title={
        reduced
          ? "Secondary charts are hidden to save data. Press to load them."
          : "Hide secondary charts and keep KPIs and the treemap, for slow or metered connections."
      }
      onClick={() => onChange(!reduced)}
    >
      Reduced data
    </Button>
  );
}

/** Explains what is hidden and offers the way back. Announced politely. */
export function ReducedDataNotice({
  source,
  onShowAll,
}: {
  source: ReducedDataSource;
  onShowAll: () => void;
}) {
  return (
    <div
      role="status"
      data-testid="reduced-data-notice"
      className="flex flex-col gap-2 rounded-lg border border-border bg-surface-soft px-4 py-3 text-sm text-zinc-200 sm:flex-row sm:items-center sm:justify-between"
    >
      <p>
        Reduced data mode is on
        {source === "hint" ? " because your browser asked to save data" : ""}:
        secondary charts are not loaded. KPIs, the treemap and error states are
        unchanged.
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        data-testid="reduced-data-show-all"
        onClick={onShowAll}
      >
        Show all charts
      </Button>
    </div>
  );
}

/**
 * Wraps the nonessential sections. In reduced mode the children are not
 * rendered at all, so they unmount and their data hooks stop fetching.
 */
export function SecondaryContent({
  reduced,
  children,
}: {
  reduced: boolean;
  children: ReactNode;
}) {
  return reduced ? null : <>{children}</>;
}
