import type { ActivityHeatmap, ActivityTimeseries } from "@/lib/types";

export type UtcDayCategory = "weekday" | "weekend";

export interface WeekdayWeekendSummary {
  weekdayOperations: number;
  weekendOperations: number;
  totalOperations: number;
  weekdayTransactions: number;
  weekendTransactions: number;
  totalTransactions: number;
  weekdayShareOpsPct: number;
  weekendShareOpsPct: number;
  weekdayShareTxPct: number;
  weekendShareTxPct: number;
  weekdayDays: number;
  weekendDays: number;
  totalDays: number;
  weekdayAvgDailyOps: number;
  weekendAvgDailyOps: number;
  weekdayAvgDailyTx: number;
  weekendAvgDailyTx: number;
  isShortPeriod: boolean;
  coverageNote: string | null;
}

const DAY_MS = 86_400_000;

/** Classify a Date or ISO-8601 timestamp using strict UTC day boundaries (Sat=6, Sun=0). */
export function classifyUtcDayType(value: Date | string): UtcDayCategory {
  const date = typeof value === "string" ? new Date(value) : value;
  const utcDay = date.getUTCDay();
  return utcDay === 0 || utcDay === 6 ? "weekend" : "weekday";
}

export function isUtcWeekend(value: Date | string): boolean {
  return classifyUtcDayType(value) === "weekend";
}

/** Count distinct UTC calendar days covered by an inclusive [start, end] window. */
export function countUtcDaysInWindow(
  startIso: string,
  endIso: string,
): { weekdayDays: number; weekendDays: number; totalDays: number } {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    return { weekdayDays: 0, weekendDays: 0, totalDays: 0 };
  }

  const cursor = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
  const last = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
  let weekdayDays = 0;
  let weekendDays = 0;

  for (let ts = cursor; ts <= last; ts += DAY_MS) {
    if (isUtcWeekend(new Date(ts))) {
      weekendDays += 1;
    } else {
      weekdayDays += 1;
    }
  }

  return { weekdayDays, weekendDays, totalDays: weekdayDays + weekendDays };
}

function formatCoverageNote(
  totalDays: number,
  weekdayDays: number,
  weekendDays: number,
): string | null {
  if (totalDays >= 7) {
    return null;
  }
  const dayWord = totalDays === 1 ? "day" : "days";
  const wdWord = weekdayDays === 1 ? "weekday" : "weekdays";
  const weWord = weekendDays === 1 ? "weekend day" : "weekend days";
  return `Partial week window (${totalDays} UTC ${dayWord}: ${weekdayDays} ${wdWord}, ${weekendDays} ${weWord}). Select 7d or 30d for a complete weekday vs. weekend cycle.`;
}

export function computeWeekdayWeekendComparison(input: {
  start: string;
  end: string;
  timeseries?: ActivityTimeseries;
  heatmap?: ActivityHeatmap;
}): WeekdayWeekendSummary {
  const { weekdayDays, weekendDays, totalDays } = countUtcDaysInWindow(input.start, input.end);
  let weekdayOperations = 0;
  let weekendOperations = 0;
  let weekdayTransactions = 0;
  let weekendTransactions = 0;

  if (input.timeseries && input.timeseries.buckets.length > 0) {
    for (const bucket of input.timeseries.buckets) {
      if (isUtcWeekend(bucket.timestamp)) {
        weekendOperations += bucket.operations;
        weekendTransactions += bucket.transactions;
      } else {
        weekdayOperations += bucket.operations;
        weekdayTransactions += bucket.transactions;
      }
    }
  } else if (input.heatmap && input.heatmap.buckets.length > 0) {
    for (const bucket of input.heatmap.buckets) {
      if (bucket.dayOfWeek === 0 || bucket.dayOfWeek === 6) {
        weekendOperations += bucket.operations;
        weekendTransactions += bucket.transactions;
      } else {
        weekdayOperations += bucket.operations;
        weekdayTransactions += bucket.transactions;
      }
    }
  }

  const totalOperations = weekdayOperations + weekendOperations;
  const totalTransactions = weekdayTransactions + weekendTransactions;
  const pct = (part: number, whole: number): number =>
    whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0;
  const avg = (total: number, days: number): number =>
    days > 0 ? Math.round(total / days) : 0;
  const isShortPeriod = totalDays < 7;

  return {
    weekdayOperations,
    weekendOperations,
    totalOperations,
    weekdayTransactions,
    weekendTransactions,
    totalTransactions,
    weekdayShareOpsPct: pct(weekdayOperations, totalOperations),
    weekendShareOpsPct: pct(weekendOperations, totalOperations),
    weekdayShareTxPct: pct(weekdayTransactions, totalTransactions),
    weekendShareTxPct: pct(weekendTransactions, totalTransactions),
    weekdayDays,
    weekendDays,
    totalDays,
    weekdayAvgDailyOps: avg(weekdayOperations, weekdayDays),
    weekendAvgDailyOps: avg(weekendOperations, weekendDays),
    weekdayAvgDailyTx: avg(weekdayTransactions, weekdayDays),
    weekendAvgDailyTx: avg(weekendTransactions, weekendDays),
    isShortPeriod,
    coverageNote: formatCoverageNote(totalDays, weekdayDays, weekendDays),
  };
}

/** Deterministic 7-day UTC fixture dataset (Mon 2026-01-05 .. Sun 2026-01-11) for UI review & tests. */
export const WEEKDAY_WEEKEND_FIXTURE: {
  start: string;
  end: string;
  timeseries: ActivityTimeseries;
} = {
  start: "2026-01-05T00:00:00.000Z",
  end: "2026-01-11T23:59:59.999Z",
  timeseries: {
    granularity: "day",
    buckets: [
      { timestamp: "2026-01-05T00:00:00.000Z", label: "Mon", operations: 920_000, transactions: 310_000 },
      { timestamp: "2026-01-06T00:00:00.000Z", label: "Tue", operations: 950_000, transactions: 325_000 },
      { timestamp: "2026-01-07T00:00:00.000Z", label: "Wed", operations: 980_000, transactions: 340_000 },
      { timestamp: "2026-01-08T00:00:00.000Z", label: "Thu", operations: 910_000, transactions: 305_000 },
      { timestamp: "2026-01-09T00:00:00.000Z", label: "Fri", operations: 890_000, transactions: 295_000 },
      { timestamp: "2026-01-10T00:00:00.000Z", label: "Sat", operations: 540_000, transactions: 190_000 },
      { timestamp: "2026-01-11T00:00:00.000Z", label: "Sun", operations: 510_000, transactions: 185_000 },
    ],
    totals: { operations: 5_700_000, transactions: 1_950_000 },
  },
};
