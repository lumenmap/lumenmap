/**
 * In-process rolling window of public API route timings.
 * Surfaces p50/p95 on /api/health when latency SLO tracking is enabled.
 * Fixture mode stays a cheap no-op unless LUMENMAP_LATENCY_SLO is set.
 */

import { endTimer, startTimer } from "@/lib/log";

export const LATENCY_SLO_ROUTES = [
  "/api/v1/activity",
  "/api/v1/timeseries",
  "/api/v1/flow",
  "/api/v1/dapps",
] as const;

export type LatencySloRoute = (typeof LATENCY_SLO_ROUTES)[number];

/** Default number of recent samples kept per route. */
export const DEFAULT_LATENCY_WINDOW_SIZE = 200;

/**
 * Operator p95 budgets in milliseconds for public API routes.
 * Documented in docs/vercel-runbook.md.
 */
export const LATENCY_SLO_P95_MS: Record<LatencySloRoute, number> = {
  "/api/v1/activity": 2500,
  "/api/v1/timeseries": 2000,
  "/api/v1/flow": 2500,
  "/api/v1/dapps": 2000,
};

export type LatencyRouteSummary = {
  count: number;
  p50Ms: number | null;
  p95Ms: number | null;
  sloP95Ms: number;
  withinSlo: boolean | null;
};

export type LatencySloHealth = {
  enabled: true;
  windowSize: number;
  routes: Record<LatencySloRoute, LatencyRouteSummary>;
};

const samples = new Map<LatencySloRoute, number[]>();

function isLatencySloRoute(route: string): route is LatencySloRoute {
  return (LATENCY_SLO_ROUTES as readonly string[]).includes(route);
}

function isTruthyFlag(raw: string | undefined): boolean {
  if (raw === undefined) return false;
  const value = raw.trim().toLowerCase();
  return value === "1" || value === "true" || value === "on";
}

function isFalsyFlag(raw: string | undefined): boolean {
  if (raw === undefined) return false;
  const value = raw.trim().toLowerCase();
  return value === "0" || value === "false" || value === "off";
}

/**
 * Latency SLO tracking is a cheap no-op in fixture mode unless explicitly
 * enabled. Live processes collect samples unless the flag is turned off.
 */
export function isLatencySloEnabled(
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): boolean {
  const flag = env.LUMENMAP_LATENCY_SLO;
  if (isFalsyFlag(flag)) return false;
  if (isTruthyFlag(flag)) return true;
  return env.LUMENMAP_DATA_SOURCE !== "fixture";
}

export function getLatencyWindowSize(
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): number {
  const raw = env.LUMENMAP_LATENCY_WINDOW_SIZE;
  if (raw === undefined || raw === "") return DEFAULT_LATENCY_WINDOW_SIZE;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > 10_000) {
    return DEFAULT_LATENCY_WINDOW_SIZE;
  }
  return value;
}

/**
 * Nearest-rank percentile. `percentile` is in [0, 100].
 * Returns null for an empty sample list or an out-of-range percentile.
 */
export function computePercentile(
  values: readonly number[],
  percentile: number,
): number | null {
  if (values.length === 0) return null;
  if (!Number.isFinite(percentile) || percentile < 0 || percentile > 100) {
    return null;
  }

  const sorted = [...values].sort((a, b) => a - b);
  if (percentile === 0) return sorted[0]!;

  const rank = Math.ceil((percentile / 100) * sorted.length);
  const index = Math.min(sorted.length, Math.max(1, rank)) - 1;
  return sorted[index]!;
}

export function resetLatencySlo(): void {
  samples.clear();
}

export function recordRouteTiming(route: string, durationMs: number): void {
  if (!isLatencySloEnabled()) return;
  if (!isLatencySloRoute(route)) return;
  if (!Number.isFinite(durationMs) || durationMs < 0) return;

  const windowSize = getLatencyWindowSize();
  const bucket = samples.get(route) ?? [];
  bucket.push(Math.round(durationMs));
  while (bucket.length > windowSize) {
    bucket.shift();
  }
  samples.set(route, bucket);
}

function summarizeRoute(route: LatencySloRoute): LatencyRouteSummary {
  const values = samples.get(route) ?? [];
  const p50Ms = computePercentile(values, 50);
  const p95Ms = computePercentile(values, 95);
  const sloP95Ms = LATENCY_SLO_P95_MS[route];
  return {
    count: values.length,
    p50Ms,
    p95Ms,
    sloP95Ms,
    withinSlo: p95Ms === null ? null : p95Ms <= sloP95Ms,
  };
}

/** Health payload fragment. Returns null when tracking is disabled. */
export function getLatencySloHealth(): LatencySloHealth | null {
  if (!isLatencySloEnabled()) return null;

  const routes = {} as Record<LatencySloRoute, LatencyRouteSummary>;
  for (const route of LATENCY_SLO_ROUTES) {
    routes[route] = summarizeRoute(route);
  }

  return {
    enabled: true,
    windowSize: getLatencyWindowSize(),
    routes,
  };
}

/** Wrap a handler so route wall time enters the rolling window. */
export async function withRouteTiming(
  route: string,
  handler: () => Promise<Response>,
): Promise<Response> {
  if (!isLatencySloEnabled() || !isLatencySloRoute(route)) {
    return handler();
  }

  const timer = startTimer();
  try {
    return await handler();
  } finally {
    recordRouteTiming(route, endTimer(timer));
  }
}
