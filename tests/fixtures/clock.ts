import { freezeClock, getNowMs, unfreezeClock } from "../../lib/clock";

/** Fixed instant used by freshness fixture renders. */
export const FRESHNESS_FIXTURE_NOW = "2026-06-15T12:00:00.000Z";

/** Freeze the wall clock at the shared freshness fixture instant. */
export function installFixtureClock(
  now: string | number | Date = FRESHNESS_FIXTURE_NOW,
): void {
  freezeClock(now);
}

/** Restore the live wall clock after a fixture render. */
export function restoreFixtureClock(): void {
  unfreezeClock();
}

/** ISO timestamp `minutes` before the frozen (or live) clock. */
export function isoMinutesBeforeClock(minutes: number, nowMs = getNowMs()): string {
  return new Date(nowMs - minutes * 60_000).toISOString();
}
