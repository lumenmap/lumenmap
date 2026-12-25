import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  clearCache,
  getCached,
  getLastGoodCached,
  setCache,
  setClock,
} from "@/lib/hubble/cache";
import {
  BigQueryCircuitBreaker,
  executeWithBigQueryCircuit,
  getCircuitBreakerSnapshot,
  recordBigQueryFailure,
  recordBigQuerySuccess,
  resetBigQueryCircuitBreaker,
  setCircuitBreakerClock,
} from "@/lib/hubble/circuit-breaker";
import {
  BigQueryCircuitOpenError,
  BigQueryLimitExceededError,
} from "@/lib/hubble/errors";
import { handleActivityRequest } from "@/app/api/activity/_handler";
import { handleTimeseriesRequest } from "@/app/api/v1/timeseries/_handler";

describe("BigQueryCircuitBreaker state machine", () => {
  it("opens only after reaching minSamples and errorRateThreshold in rolling window", async () => {
    const now = 1_000_000;
    const breaker = new BigQueryCircuitBreaker(
      { windowMs: 10_000, minSamples: 4, errorRateThreshold: 0.5, openDurationMs: 5_000 },
      () => now,
    );

    breaker.recordFailure(new Error("timeout 1"));
    breaker.recordSuccess();
    breaker.recordSuccess();
    assert.equal(breaker.snapshot().state, "closed");

    // 4th sample is a failure -> 2/4 = 0.5 >= 0.5 -> opens!
    breaker.recordFailure(new Error("timeout 2"));
    const snap = breaker.snapshot();
    assert.equal(snap.state, "open");
    assert.equal(snap.failures, 2);
    assert.equal(snap.totalSamples, 4);
    assert.equal(snap.retryAfterMs, 5_000);

    let called = false;
    await assert.rejects(
      () =>
        breaker.execute(async () => {
          called = true;
          return "ok";
        }),
      (err: unknown) =>
        err instanceof BigQueryCircuitOpenError &&
        err.circuitState === "open" &&
        err.retryAfterMs === 5_000,
    );
    assert.equal(called, false);
  });

  it("prunes expired failures outside the rolling window before opening", () => {
    let now = 1_000_000;
    const breaker = new BigQueryCircuitBreaker(
      { windowMs: 10_000, minSamples: 3, errorRateThreshold: 0.5, openDurationMs: 5_000 },
      () => now,
    );

    breaker.recordFailure(new Error("old 1"));
    breaker.recordFailure(new Error("old 2"));
    now += 11_000;
    breaker.recordFailure(new Error("fresh 1"));
    breaker.recordSuccess();
    assert.equal(breaker.snapshot().state, "closed");
    assert.equal(breaker.snapshot().totalSamples, 2);
  });
  it("transitions open -> half_open single-flight probe -> closed on success", async () => {
    let now = 2_000_000;
    const breaker = new BigQueryCircuitBreaker(
      { windowMs: 20_000, minSamples: 2, errorRateThreshold: 0.5, openDurationMs: 4_000 },
      () => now,
    );

    breaker.recordFailure(new Error("e1"));
    breaker.recordFailure(new Error("e2"));
    assert.equal(breaker.snapshot().state, "open");

    now += 4_000;
    assert.equal(breaker.snapshot().state, "half_open");

    let releaseProbe!: () => void;
    const probeGate = new Promise<void>((resolve) => {
      releaseProbe = resolve;
    });

    const probePromise = breaker.execute(async () => {
      await probeGate;
      return "recovered";
    });

    // Concurrent request while probe is in flight must fast-fail as half_open
    await assert.rejects(
      () => breaker.execute(async () => "stampede"),
      (err: unknown) =>
        err instanceof BigQueryCircuitOpenError && err.circuitState === "half_open",
    );

    releaseProbe();
    const res = await probePromise;
    assert.equal(res, "recovered");
    assert.equal(breaker.snapshot().state, "closed");
    assert.equal(breaker.snapshot().failures, 0);
  });

  it("re-opens circuit when the half_open probe fails", async () => {
    let now = 3_000_000;
    const breaker = new BigQueryCircuitBreaker(
      { windowMs: 20_000, minSamples: 2, errorRateThreshold: 0.5, openDurationMs: 3_000 },
      () => now,
    );

    breaker.recordFailure(new Error("e1"));
    breaker.recordFailure(new Error("e2"));
    now += 3_000;
    assert.equal(breaker.snapshot().state, "half_open");

    await assert.rejects(
      () =>
        breaker.execute(async () => {
          throw new Error("still down");
        }),
      /still down/,
    );
    assert.equal(breaker.snapshot().state, "open");
    assert.equal(breaker.snapshot().retryAfterMs, 3_000);
  });

  it("ignores BigQueryLimitExceededError caller scan-budget rejections", () => {
    const breaker = new BigQueryCircuitBreaker({
      windowMs: 10_000,
      minSamples: 2,
      errorRateThreshold: 0.5,
      openDurationMs: 5_000,
    });
    const budgetErr = new BigQueryLimitExceededError("budget", 100, "SELECT 1", {});
    breaker.recordFailure(budgetErr);
    breaker.recordFailure(budgetErr);
    assert.equal(breaker.snapshot().state, "closed");
    assert.equal(breaker.snapshot().failures, 0);
  });
});
describe("last-good cache, public 503 error envelope, and /api/health integration", () => {
  let now = 5_000_000;
  const prevFixture = process.env.LUMENMAP_DATA_SOURCE;
  const prevMin = process.env.BIGQUERY_CIRCUIT_MIN_SAMPLES;
  const prevOpen = process.env.BIGQUERY_CIRCUIT_OPEN_MS;

  beforeEach(() => {
    now = 5_000_000;
    setClock(() => now);
    setCircuitBreakerClock(() => now);
    clearCache();
    resetBigQueryCircuitBreaker();
    delete process.env.LUMENMAP_DATA_SOURCE;
    process.env.BIGQUERY_CIRCUIT_MIN_SAMPLES = "2";
    process.env.BIGQUERY_CIRCUIT_OPEN_MS = "10000";
  });

  afterEach(() => {
    setClock(() => Date.now());
    setCircuitBreakerClock(() => Date.now());
    clearCache();
    resetBigQueryCircuitBreaker();
    if (prevFixture === undefined) delete process.env.LUMENMAP_DATA_SOURCE;
    else process.env.LUMENMAP_DATA_SOURCE = prevFixture;
    if (prevMin === undefined) delete process.env.BIGQUERY_CIRCUIT_MIN_SAMPLES;
    else process.env.BIGQUERY_CIRCUIT_MIN_SAMPLES = prevMin;
    if (prevOpen === undefined) delete process.env.BIGQUERY_CIRCUIT_OPEN_MS;
    else process.env.BIGQUERY_CIRCUIT_OPEN_MS = prevOpen;
  });

  it("retains last-good cache across TTL expiry until clearCache()", () => {
    setCache("activity:test", { total: 42 }, 5);
    assert.deepEqual(getCached("activity:test"), { total: 42 });
    now += 10_000;
    assert.equal(getCached("activity:test"), null);
    assert.deepEqual(getLastGoodCached("activity:test"), { total: 42 });
    clearCache();
    assert.equal(getLastGoodCached("activity:test"), null);
  });

  it("returns fixture-safe 503 UPSTREAM_CIRCUIT_OPEN with Retry-After on routes", async () => {
    const actRes = await handleActivityRequest(
      new Request("http://localhost/api/v1/activity?period=1d"),
      async () => {
        throw new BigQueryCircuitOpenError("open", 8_500);
      },
    );
    assert.equal(actRes.status, 503);
    assert.equal(actRes.headers.get("Retry-After"), "9");
    const actBody = (await actRes.json()) as { code: string; message: string };
    assert.equal(actBody.code, "UPSTREAM_CIRCUIT_OPEN");

    const tsRes = await handleTimeseriesRequest(
      new Request("http://localhost/api/v1/timeseries?period=7d"),
      async () => {
        throw new BigQueryCircuitOpenError("half_open", 1_500);
      },
    );
    assert.equal(tsRes.status, 503);
    assert.equal(tsRes.headers.get("Retry-After"), "2");
    const tsBody = (await tsRes.json()) as { code: string };
    assert.equal(tsBody.code, "UPSTREAM_CIRCUIT_OPEN");
  });

  it("reports closed, open, and half_open states on GET /api/health", async () => {
    const { GET } = await import("@/app/api/health/route");
    let res = await GET(new Request("http://localhost/api/health?type=readiness"));
    let body = (await res.json()) as {
      checks: { circuitBreaker: { status: string; state: string; retryAfterMs: number } };
    };
    assert.equal(body.checks.circuitBreaker.status, "ok");
    assert.equal(body.checks.circuitBreaker.state, "closed");

    recordBigQueryFailure(new Error("upstream 500 #1"));
    recordBigQueryFailure(new Error("upstream 500 #2"));
    assert.equal(getCircuitBreakerSnapshot().state, "open");

    res = await GET(new Request("http://localhost/api/health?type=readiness"));
    body = (await res.json()) as typeof body;
    assert.equal(body.checks.circuitBreaker.status, "degraded");
    assert.equal(body.checks.circuitBreaker.state, "open");
    assert.equal(body.checks.circuitBreaker.retryAfterMs, 10_000);

    now += 10_000;
    res = await GET(new Request("http://localhost/api/health?type=readiness"));
    body = (await res.json()) as typeof body;
    assert.equal(body.checks.circuitBreaker.status, "degraded");
    assert.equal(body.checks.circuitBreaker.state, "half_open");

    await executeWithBigQueryCircuit(async () => "ok");
    recordBigQuerySuccess();
    res = await GET(new Request("http://localhost/api/health?type=readiness"));
    body = (await res.json()) as typeof body;
    assert.equal(body.checks.circuitBreaker.status, "ok");
    assert.equal(body.checks.circuitBreaker.state, "closed");
  });
});
