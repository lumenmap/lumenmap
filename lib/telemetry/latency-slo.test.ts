import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  computePercentile,
  getLatencySloHealth,
  isLatencySloEnabled,
  recordRouteTiming,
  resetLatencySlo,
  withRouteTiming,
} from "./latency-slo";

describe("computePercentile", () => {
  it("returns null for an empty sample list", () => {
    assert.equal(computePercentile([], 50), null);
    assert.equal(computePercentile([], 95), null);
  });

  it("returns null for a percentile outside 0–100", () => {
    assert.equal(computePercentile([10, 20], -1), null);
    assert.equal(computePercentile([10, 20], 101), null);
    assert.equal(computePercentile([10, 20], Number.NaN), null);
  });

  it("returns the only sample for p50 and p95", () => {
    assert.equal(computePercentile([42], 50), 42);
    assert.equal(computePercentile([42], 95), 42);
  });

  it("uses nearest-rank on a 1–100 series", () => {
    const values = Array.from({ length: 100 }, (_, i) => i + 1);
    assert.equal(computePercentile(values, 50), 50);
    assert.equal(computePercentile(values, 95), 95);
    assert.equal(computePercentile(values, 0), 1);
    assert.equal(computePercentile(values, 100), 100);
  });

  it("sorts unsorted fake timings before ranking", () => {
    const values = [90, 10, 50, 20, 80, 30, 70, 40, 60, 100];
    assert.equal(computePercentile(values, 50), 50);
    assert.equal(computePercentile(values, 95), 100);
  });
});

describe("latency SLO rolling window", () => {
  const previous = {
    source: process.env.LUMENMAP_DATA_SOURCE,
    flag: process.env.LUMENMAP_LATENCY_SLO,
    window: process.env.LUMENMAP_LATENCY_WINDOW_SIZE,
  };

  beforeEach(() => {
    resetLatencySlo();
    delete process.env.LUMENMAP_DATA_SOURCE;
    delete process.env.LUMENMAP_LATENCY_SLO;
    delete process.env.LUMENMAP_LATENCY_WINDOW_SIZE;
  });

  afterEach(() => {
    resetLatencySlo();
    if (previous.source === undefined) delete process.env.LUMENMAP_DATA_SOURCE;
    else process.env.LUMENMAP_DATA_SOURCE = previous.source;
    if (previous.flag === undefined) delete process.env.LUMENMAP_LATENCY_SLO;
    else process.env.LUMENMAP_LATENCY_SLO = previous.flag;
    if (previous.window === undefined) delete process.env.LUMENMAP_LATENCY_WINDOW_SIZE;
    else process.env.LUMENMAP_LATENCY_WINDOW_SIZE = previous.window;
  });

  it("stays a no-op in fixture mode by default", () => {
    process.env.LUMENMAP_DATA_SOURCE = "fixture";
    delete process.env.LUMENMAP_LATENCY_SLO;
    assert.equal(isLatencySloEnabled(), false);
    recordRouteTiming("/api/v1/activity", 40);
    assert.equal(getLatencySloHealth(), null);
  });

  it("records fake timings and reports p50/p95 when enabled", () => {
    process.env.LUMENMAP_DATA_SOURCE = "fixture";
    process.env.LUMENMAP_LATENCY_SLO = "1";
    for (const ms of [10, 20, 30, 40, 50, 60, 70, 80, 90, 200]) {
      recordRouteTiming("/api/v1/activity", ms);
      recordRouteTiming("/api/v1/timeseries", ms + 5);
    }

    const health = getLatencySloHealth();
    assert.ok(health);
    assert.equal(health.enabled, true);
    assert.equal(health.routes["/api/v1/activity"].count, 10);
    assert.equal(health.routes["/api/v1/activity"].p50Ms, 50);
    assert.equal(health.routes["/api/v1/activity"].p95Ms, 200);
    assert.equal(health.routes["/api/v1/timeseries"].p50Ms, 55);
    assert.equal(health.routes["/api/v1/activity"].withinSlo, true);
  });

  it("drops the oldest sample once the window is full", () => {
    process.env.LUMENMAP_LATENCY_SLO = "1";
    process.env.LUMENMAP_LATENCY_WINDOW_SIZE = "3";
    recordRouteTiming("/api/v1/activity", 10);
    recordRouteTiming("/api/v1/activity", 20);
    recordRouteTiming("/api/v1/activity", 30);
    recordRouteTiming("/api/v1/activity", 40);

    const health = getLatencySloHealth();
    assert.ok(health);
    assert.equal(health.routes["/api/v1/activity"].count, 3);
    assert.equal(health.routes["/api/v1/activity"].p50Ms, 30);
  });

  it("ignores health-route timings and invalid durations", () => {
    process.env.LUMENMAP_LATENCY_SLO = "1";
    recordRouteTiming("/api/health", 12);
    recordRouteTiming("/api/v1/activity", Number.NaN);
    recordRouteTiming("/api/v1/activity", -4);
    const health = getLatencySloHealth();
    assert.ok(health);
    assert.equal(health.routes["/api/v1/activity"].count, 0);
  });

  it("times a wrapped handler when tracking is enabled", async () => {
    process.env.LUMENMAP_LATENCY_SLO = "1";
    const response = await withRouteTiming("/api/v1/activity", async () => {
      return new Response(null, { status: 200 });
    });
    assert.equal(response.status, 200);
    const health = getLatencySloHealth();
    assert.ok(health);
    assert.equal(health.routes["/api/v1/activity"].count, 1);
    assert.ok((health.routes["/api/v1/activity"].p50Ms ?? -1) >= 0);
  });
});
