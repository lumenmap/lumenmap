"use client";

import { useCallback, useRef, useState } from "react";
import { PERIOD_OPTIONS, parseCustomPeriod } from "@/lib/periods";
import { Button } from "@/components/ui/button";
import { useDashboard } from "@/components/dashboard/DashboardProvider";
import { CustomDateRangePicker } from "@/components/dashboard/CustomDateRangePicker";
import type { BaselineWindow } from "@/lib/comparison";
import type { Period } from "@/lib/types";

export function PeriodSelector() {
  const {
    period,
    setPeriod,
    comparePeriod,
    setComparePeriod,
    baseline,
    setBaseline,
  } = useDashboard();
  const groupRef = useRef<HTMLDivElement>(null);
  const [showCustomPicker, setShowCustomPicker] = useState(false);
  const customButtonRef = useRef<HTMLDivElement>(null);

  const isCustomPeriod = period.startsWith("custom:");
  const customLabel = isCustomPeriod 
    ? (() => {
        const parsed = parseCustomPeriod(period);
        if (parsed.ok) {
          const formatDate = (d: Date) => d.toISOString().split('T')[0];
          return `${formatDate(parsed.range.start)} to ${formatDate(parsed.range.end)}`;
        }
        return "Custom";
      })()
    : null;

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const options = PERIOD_OPTIONS;
      const currentIndex = options.findIndex((o) => o.value === period);
      let nextIndex: number | null = null;

      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        nextIndex = (currentIndex + 1) % options.length;
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        nextIndex = (currentIndex - 1 + options.length) % options.length;
      }

      if (nextIndex !== null) {
        e.preventDefault();
        const nextValue = options[nextIndex].value;
        setPeriod(nextValue);
        const buttons =
          groupRef.current?.querySelectorAll<HTMLButtonElement>("[role=radio]");
        buttons?.[nextIndex]?.focus();
      }
    },
    [period, setPeriod],
  );

  const handleCustomApply = (customPeriod: Period) => {
    setPeriod(customPeriod);
    setShowCustomPicker(false);
  };

  return (
    <div className="space-y-2">
      <div
        ref={groupRef}
        role="radiogroup"
        aria-label="Time period"
        className="flex flex-wrap gap-2"
        onKeyDown={handleKeyDown}
      >
        {PERIOD_OPTIONS.map((option) => (
          <Button
            key={option.value}
            role="radio"
            aria-checked={period === option.value}
            variant={period === option.value ? "default" : "outline"}
            size="sm"
            tabIndex={period === option.value ? 0 : -1}
            onClick={() => setPeriod(option.value)}
          >
            {option.label}
          </Button>
        ))}
        <div ref={customButtonRef} className="relative">
          <Button
            role="radio"
            aria-checked={isCustomPeriod}
            variant={isCustomPeriod ? "default" : "outline"}
            size="sm"
            tabIndex={isCustomPeriod ? 0 : -1}
            onClick={() => setShowCustomPicker(!showCustomPicker)}
            title={customLabel ?? "Select custom date range"}
          >
            {customLabel ?? "Custom"}
          </Button>
          {showCustomPicker && (
            <CustomDateRangePicker
              onApply={handleCustomApply}
              onCancel={() => setShowCustomPicker(false)}
            />
          )}
        </div>
      </div>
      <label className="flex items-center justify-end gap-2 text-xs text-text-secondary">
        Compare with
        <select
          aria-label="Compare with baseline window"
          value={baseline ?? comparePeriod ?? ""}
          onChange={(event) => {
            const val = event.target.value;
            if (!val) {
              setComparePeriod(null);
              setBaseline?.(null);
            } else if (val === "prev") {
              setComparePeriod(null);
              setBaseline?.("prev");
            } else {
              setComparePeriod(val as typeof period);
              setBaseline?.(val as BaselineWindow);
            }
          }}
          className="rounded-md border border-border bg-background px-2 py-1.5 text-text-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <option value="">Off</option>
          <option value="prev">Previous window (prev)</option>
          {PERIOD_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
