/**
 * Wall-clock helper for freshness UI and tests.
 *
 * Production reads `Date.now()`. Tests freeze time with `freezeClock` so
 * relative labels stay deterministic.
 */

let frozenNowMs: number | null = null;

/** Current time in milliseconds since the Unix epoch. */
export function getNowMs(): number {
  return frozenNowMs ?? Date.now();
}

/** Current time as a `Date`. */
export function getNow(): Date {
  return new Date(getNowMs());
}

/**
 * Freeze the clock at an ISO timestamp, epoch milliseconds, or `Date`.
 * Intended for tests and fixture renders.
 */
export function freezeClock(at: string | number | Date): void {
  const ms = typeof at === "number" ? at : new Date(at).getTime();
  if (Number.isNaN(ms)) {
    throw new Error(`freezeClock: invalid instant ${String(at)}`);
  }
  frozenNowMs = ms;
}

/** Restore the live wall clock after `freezeClock`. */
export function unfreezeClock(): void {
  frozenNowMs = null;
}
