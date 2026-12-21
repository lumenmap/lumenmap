/**
 * Compact relative freshness labels and absolute UTC formatting.
 *
 * Visible UI uses relative phrasing (`12m ago`). Absolute UTC stays in the
 * tooltip and in screen-reader text. Formatting is independent of the
 * viewer's local timezone.
 */

/** How often the freshness indicator recomputes relative labels. */
export const RELATIVE_TIME_UPDATE_MS = 30_000;

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

/**
 * Format an ISO timestamp as `YYYY-MM-DD HH:mm UTC`.
 * Returns `null` when the input is missing or unparseable.
 */
export function formatAbsoluteUtc(iso: string | undefined | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;

  return (
    `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}` +
    ` ${pad2(date.getUTCHours())}:${pad2(date.getUTCMinutes())} UTC`
  );
}

/**
 * Compact relative label for a data-through timestamp, e.g. `12m ago`.
 *
 * Buckets:
 * - under 1 minute: `<1m ago`
 * - under 60 minutes: `Nm ago`
 * - under 24 hours: `Nh ago` or `Nh Mm ago`
 * - 24 hours and over: `Nd ago`
 *
 * Future timestamps (clock skew) are treated as `<1m ago`.
 * Returns `null` when the input is missing or unparseable.
 */
export function formatRelativeTime(
  iso: string | undefined | null,
  nowMs: number,
): string | null {
  if (!iso) return null;
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return null;

  const deltaMs = Math.max(0, nowMs - then);
  if (deltaMs < MINUTE_MS) return "<1m ago";

  const mins = Math.floor(deltaMs / MINUTE_MS);
  if (mins < 60) return `${mins}m ago`;

  const hours = Math.floor(deltaMs / HOUR_MS);
  if (hours < 24) {
    const remainMins = mins % 60;
    return remainMins > 0 ? `${hours}h ${remainMins}m ago` : `${hours}h ago`;
  }

  const days = Math.floor(deltaMs / DAY_MS);
  return `${days}d ago`;
}
