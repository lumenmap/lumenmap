import { PERIOD_OPTIONS } from "@/lib/periods";
import type { Period } from "@/lib/types";

export type PresetPeriod = "1d" | "7d" | "30d" | "month";

export interface NumericDelta {
  absolute: number;
  percent: number | null;
}

export type BaselineWindow = "prev" | PresetPeriod;

export type BaselineParseResult =
  | { valid: true; baseline: BaselineWindow | null; warning: null }
  | { valid: false; baseline: null; warning: string };

const PRESET_VALUES = new Set<string>(PERIOD_OPTIONS.map((o) => o.value));

export function isPresetPeriod(value: string | null | undefined): value is PresetPeriod {
  return Boolean(value && PRESET_VALUES.has(value));
}

export function calculateDelta(
  baseline: number,
  comparison: number,
): NumericDelta {
  const absolute = comparison - baseline;
  return {
    absolute,
    percent: baseline === 0 ? null : (absolute / baseline) * 100,
  };
}

/**
 * Compute change from baseline -> primary for URL compare-periods mode
 * (`comparison` / delta vs baseline).
 */
export function classifyDeltaDirection(delta: number): "up" | "down" | "flat" {
  if (delta > 0) return "up";
  if (delta < 0) return "down";
  return "flat";
}

/**
 * Validate `baseline` URL param against the primary `period`.
 * Refuses self-comparisons (e.g. `period=7d&baseline=7d`), custom-vs-custom
 * combinations, and unrecognized window tokens.
 */
export function validateBaselineSelection(
  primaryPeriod: Period,
  rawBaseline: string | null | undefined,
): BaselineParseResult {
  const normalized = rawBaseline?.trim();
  if (!normalized) {
    return { valid: true, baseline: null, warning: null };
  }

  if (normalized === "prev") {
    if (!isPresetPeriod(primaryPeriod)) {
      return {
        valid: false,
        baseline: null,
        warning:
          'Previous-window baseline ("prev") is only supported for preset primary windows (1d, 7d, 30d, month).',
      };
    }
    return { valid: true, baseline: "prev", warning: null };
  }

  if (!isPresetPeriod(normalized)) {
    return {
      valid: false,
      baseline: null,
      warning: `Unsupported baseline "${normalized}". Choose "prev" or a preset window (1d, 7d, 30d, month).`,
    };
  }

  if (normalized === primaryPeriod) {
    return {
      valid: false,
      baseline: null,
      warning: `Baseline "${normalized}" matches primary window "${primaryPeriod}" and cannot be compared against itself.`,
    };
  }

  return { valid: true, baseline: normalized, warning: null };
}

export function formatBaselineLabel(
  primaryPeriod: Period,
  baseline: BaselineWindow,
): string {
  if (baseline === "prev") {
    const primaryLabel =
      PERIOD_OPTIONS.find((item) => item.value === primaryPeriod)?.label ??
      primaryPeriod;
    return `Previous ${primaryLabel}`;
  }
  return (
    PERIOD_OPTIONS.find((item) => item.value === baseline)?.label ?? baseline
  );
}
