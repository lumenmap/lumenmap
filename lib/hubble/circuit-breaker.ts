import {
  BigQueryCircuitOpenError,
  BigQueryLimitExceededError,
  isBytesBilledLimitExceededError,
} from "@/lib/hubble/errors";

export type CircuitState = "closed" | "open" | "half_open";

export type CircuitBreakerConfig = {
  windowMs: number;
  minSamples: number;
  errorRateThreshold: number;
  openDurationMs: number;
};

export type CircuitBreakerSnapshot = {
  state: CircuitState;
  failures: number;
  successes: number;
  totalSamples: number;
  errorRate: number;
  windowMs: number;
  openDurationMs: number;
  minSamples: number;
  errorRateThreshold: number;
  openedAt: string | null;
  retryAfterMs: number;
  probeInFlight: boolean;
};

export const DEFAULT_CIRCUIT_WINDOW_MS = 60_000;
export const DEFAULT_CIRCUIT_MIN_SAMPLES = 5;
export const DEFAULT_CIRCUIT_ERROR_RATE_THRESHOLD = 0.5;
export const DEFAULT_CIRCUIT_OPEN_MS = 30_000;

export function getCircuitWindowMs(): number {
  const raw = process.env.BIGQUERY_CIRCUIT_WINDOW_MS;
  if (!raw) return DEFAULT_CIRCUIT_WINDOW_MS;
  const val = Number(raw);
  if (!Number.isInteger(val) || val < 1_000 || val > 3_600_000) {
    return DEFAULT_CIRCUIT_WINDOW_MS;
  }
  return val;
}

export function getCircuitMinSamples(): number {
  const raw = process.env.BIGQUERY_CIRCUIT_MIN_SAMPLES;
  if (!raw) return DEFAULT_CIRCUIT_MIN_SAMPLES;
  const val = Number(raw);
  if (!Number.isInteger(val) || val < 1 || val > 1_000) {
    return DEFAULT_CIRCUIT_MIN_SAMPLES;
  }
  return val;
}

export function getCircuitErrorRateThreshold(): number {
  const raw = process.env.BIGQUERY_CIRCUIT_ERROR_RATE_THRESHOLD;
  if (!raw) return DEFAULT_CIRCUIT_ERROR_RATE_THRESHOLD;
  const val = Number(raw);
  if (!Number.isFinite(val) || val <= 0 || val > 1) {
    return DEFAULT_CIRCUIT_ERROR_RATE_THRESHOLD;
  }
  return val;
}

export function getCircuitOpenDurationMs(): number {
  const raw = process.env.BIGQUERY_CIRCUIT_OPEN_MS;
  if (!raw) return DEFAULT_CIRCUIT_OPEN_MS;
  const val = Number(raw);
  if (!Number.isInteger(val) || val < 100 || val > 600_000) {
    return DEFAULT_CIRCUIT_OPEN_MS;
  }
  return val;
}
export function shouldCountCircuitFailure(error: unknown): boolean {
  if (error instanceof BigQueryCircuitOpenError) return false;
  if (error instanceof BigQueryLimitExceededError) return false;
  if (isBytesBilledLimitExceededError(error)) return false;
  return true;
}

type Sample = { atMs: number; ok: boolean };

export class BigQueryCircuitBreaker {
  private state: CircuitState = "closed";
  private openedAtMs: number | null = null;
  private probeInFlight = false;
  private samples: Sample[] = [];
  private clock: () => number;
  private configOverride?: Partial<CircuitBreakerConfig>;

  constructor(
    configOverride?: Partial<CircuitBreakerConfig>,
    clock: () => number = () => Date.now(),
  ) {
    this.configOverride = configOverride;
    this.clock = clock;
  }

  public setClock(clock: () => number): void {
    this.clock = clock;
  }

  public reset(): void {
    this.state = "closed";
    this.openedAtMs = null;
    this.probeInFlight = false;
    this.samples = [];
  }

  private resolveConfig(): CircuitBreakerConfig {
    return {
      windowMs: this.configOverride?.windowMs ?? getCircuitWindowMs(),
      minSamples: this.configOverride?.minSamples ?? getCircuitMinSamples(),
      errorRateThreshold:
        this.configOverride?.errorRateThreshold ??
        getCircuitErrorRateThreshold(),
      openDurationMs:
        this.configOverride?.openDurationMs ?? getCircuitOpenDurationMs(),
    };
  }

  private pruneSamples(nowMs: number, windowMs: number): void {
    const cutoff = nowMs - windowMs;
    while (this.samples.length > 0 && this.samples[0]!.atMs < cutoff) {
      this.samples.shift();
    }
  }
  public snapshot(nowMs = this.clock()): CircuitBreakerSnapshot {
    const cfg = this.resolveConfig();
    this.pruneSamples(nowMs, cfg.windowMs);

    let effectiveState = this.state;
    let retryAfterMs = 0;

    if (this.state === "open" && this.openedAtMs !== null) {
      const elapsed = nowMs - this.openedAtMs;
      if (elapsed >= cfg.openDurationMs) {
        effectiveState = "half_open";
        retryAfterMs = 0;
      } else {
        retryAfterMs = cfg.openDurationMs - elapsed;
      }
    } else if (this.state === "half_open" && this.probeInFlight) {
      retryAfterMs = Math.min(2_000, cfg.openDurationMs);
    }

    let failures = 0;
    let successes = 0;
    for (const s of this.samples) {
      if (s.ok) successes += 1;
      else failures += 1;
    }
    const totalSamples = failures + successes;
    const errorRate = totalSamples === 0 ? 0 : failures / totalSamples;

    return {
      state: effectiveState,
      failures,
      successes,
      totalSamples,
      errorRate,
      windowMs: cfg.windowMs,
      openDurationMs: cfg.openDurationMs,
      minSamples: cfg.minSamples,
      errorRateThreshold: cfg.errorRateThreshold,
      openedAt:
        this.openedAtMs !== null ? new Date(this.openedAtMs).toISOString() : null,
      retryAfterMs,
      probeInFlight: this.probeInFlight,
    };
  }

  public beforeCall(): { probe: boolean } {
    const nowMs = this.clock();
    const cfg = this.resolveConfig();

    if (this.state === "open") {
      const elapsed = this.openedAtMs !== null ? nowMs - this.openedAtMs : cfg.openDurationMs;
      if (elapsed < cfg.openDurationMs) {
        throw new BigQueryCircuitOpenError("open", cfg.openDurationMs - elapsed);
      }
      this.state = "half_open";
      this.probeInFlight = false;
    }

    if (this.state === "half_open") {
      if (this.probeInFlight) {
        throw new BigQueryCircuitOpenError(
          "half_open",
          Math.min(2_000, cfg.openDurationMs),
        );
      }
      this.probeInFlight = true;
      return { probe: true };
    }

    return { probe: false };
  }
  public recordSuccess(): void {
    const nowMs = this.clock();
    const cfg = this.resolveConfig();
    if (this.state === "half_open") {
      this.state = "closed";
      this.openedAtMs = null;
      this.probeInFlight = false;
      this.samples = [{ atMs: nowMs, ok: true }];
      return;
    }
    this.pruneSamples(nowMs, cfg.windowMs);
    this.samples.push({ atMs: nowMs, ok: true });
  }

  public recordFailure(error: unknown): void {
    const nowMs = this.clock();
    const cfg = this.resolveConfig();

    if (!shouldCountCircuitFailure(error)) {
      if (this.state === "half_open" && this.probeInFlight) {
        this.probeInFlight = false;
      }
      return;
    }

    if (this.state === "half_open") {
      this.state = "open";
      this.openedAtMs = nowMs;
      this.probeInFlight = false;
      this.samples.push({ atMs: nowMs, ok: false });
      return;
    }

    this.pruneSamples(nowMs, cfg.windowMs);
    this.samples.push({ atMs: nowMs, ok: false });

    const failures = this.samples.reduce((acc, s) => acc + (s.ok ? 0 : 1), 0);
    const total = this.samples.length;
    if (
      total >= cfg.minSamples &&
      failures / total >= cfg.errorRateThreshold
    ) {
      this.state = "open";
      this.openedAtMs = nowMs;
      this.probeInFlight = false;
    }
  }

  public async execute<T>(fn: () => Promise<T>): Promise<T> {
    this.beforeCall();
    try {
      const res = await fn();
      this.recordSuccess();
      return res;
    } catch (error) {
      this.recordFailure(error);
      throw error;
    }
  }
}

const defaultBreaker = new BigQueryCircuitBreaker();

export function setCircuitBreakerClock(clock: () => number): void {
  defaultBreaker.setClock(clock);
}

export function resetBigQueryCircuitBreaker(): void {
  defaultBreaker.reset();
}

export function getCircuitBreakerSnapshot(nowMs?: number): CircuitBreakerSnapshot {
  return defaultBreaker.snapshot(nowMs);
}

export function recordBigQuerySuccess(): void {
  defaultBreaker.recordSuccess();
}

export function recordBigQueryFailure(error: unknown): void {
  defaultBreaker.recordFailure(error);
}

export async function executeWithBigQueryCircuit<T>(fn: () => Promise<T>): Promise<T> {
  return defaultBreaker.execute(fn);
}
