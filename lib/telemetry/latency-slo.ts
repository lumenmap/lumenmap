import { isFixtureMode } from "@/lib/data-source";
import type { TracedRoute } from "@/lib/telemetry/tracing";

export const SLO_TARGETS_MS: Record<TracedRoute, number> = {
  "/api/v1/activity": 1_500,
  "/api/v1/timeseries": 1_500,
  "/api/v1/flow": 1_800,
  "/api/v1/dapps": 800,
  "/api/health": 500,
};

export interface RouteLatencySummary {
  route: TracedRoute;
  count: number;
  p50Ms: number | null;
  p95Ms: number | null;
  targetP95Ms: number;
  withinSlo: boolean;
}

export interface LatencySloSnapshot {
  enabled: boolean;
  windowSize: number;
  routes: RouteLatencySummary[];
}

const MAX_SAMPLES_PER_ROUTE = 200;
const samplesByRoute = new Map<TracedRoute, number[]>();

export function isLatencySloEnabled(
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): boolean {
  const explicit = env.LUMENMAP_LATENCY_SLO?.trim().toLowerCase();
  if (explicit === "1" || explicit === "true") return true;
  if (explicit === "0" || explicit === "false") return false;
  // Cheap no-op in fixture mode by default unless explicitly opted in.
  return !isFixtureMode(env);
}

/**
 * Nearest-rank percentile helper in milliseconds.
 */
export function computePercentile(
  values: readonly number[],
  percentile: number,
): number | null {
  const valid = values
    .filter((v) => typeof v === "number" && Number.isFinite(v) && v >= 0)
    .sort((a, b) => a - b);
  if (valid.length === 0) return null;
  const clamped = Math.min(100, Math.max(0, percentile));
  if (clamped === 0) return Math.round(valid[0]);
  const index = Math.min(
    valid.length - 1,
    Math.max(0, Math.ceil((clamped / 100) * valid.length) - 1),
  );
  return Math.round(valid[index]);
}

export function recordRouteLatency(
  route: TracedRoute,
  durationMs: number,
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): void {
  if (!isLatencySloEnabled(env)) return;
  if (typeof durationMs !== "number" || !Number.isFinite(durationMs) || durationMs < 0) {
    return;
  }
  const existing = samplesByRoute.get(route) ?? [];
  existing.push(durationMs);
  if (existing.length > MAX_SAMPLES_PER_ROUTE) {
    existing.splice(0, existing.length - MAX_SAMPLES_PER_ROUTE);
  }
  samplesByRoute.set(route, existing);
}

export function getLatencySloSnapshot(
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): LatencySloSnapshot {
  if (!isLatencySloEnabled(env)) {
    return {
      enabled: false,
      windowSize: MAX_SAMPLES_PER_ROUTE,
      routes: [],
    };
  }

  const routes = (Object.keys(SLO_TARGETS_MS) as TracedRoute[]).map((route) => {
    const samples = samplesByRoute.get(route) ?? [];
    const p50Ms = computePercentile(samples, 50);
    const p95Ms = computePercentile(samples, 95);
    const targetP95Ms = SLO_TARGETS_MS[route];
    return {
      route,
      count: samples.length,
      p50Ms,
      p95Ms,
      targetP95Ms,
      withinSlo: p95Ms === null ? true : p95Ms <= targetP95Ms,
    };
  });

  return {
    enabled: true,
    windowSize: MAX_SAMPLES_PER_ROUTE,
    routes,
  };
}

export function resetLatencySlo(): void {
  samplesByRoute.clear();
}
