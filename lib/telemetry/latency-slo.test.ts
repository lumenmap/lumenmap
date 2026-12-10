import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  computePercentile,
  getLatencySloSnapshot,
  isLatencySloEnabled,
  recordRouteLatency,
  resetLatencySlo,
} from "./latency-slo";

describe("API latency SLO helper & health reporting", () => {
  beforeEach(() => {
    resetLatencySlo();
  });

  afterEach(() => {
    resetLatencySlo();
  });

  it("computes p50 and p95 percentiles deterministically", () => {
    assert.equal(computePercentile([], 95), null);
    assert.equal(computePercentile([42], 95), 42);
    const samples = Array.from({ length: 100 }, (_, i) => (i + 1) * 10);
    assert.equal(computePercentile(samples, 50), 500);
    assert.equal(computePercentile(samples, 95), 950);
  });

  it("tracks rolling samples per route and detects p95 SLO breaches", () => {
    const env = { LUMENMAP_LATENCY_SLO: "1" };
    for (let i = 0; i < 19; i++) {
      recordRouteLatency("/api/v1/activity", 120, env);
    }
    recordRouteLatency("/api/v1/activity", 2400, env);

    const snapshot = getLatencySloSnapshot(env);
    assert.equal(snapshot.enabled, true);
    const activity = snapshot.routes.find((r) => r.route === "/api/v1/activity");
    assert.ok(activity);
    assert.equal(activity.count, 20);
    assert.equal(activity.p50Ms, 120);
    assert.equal(activity.p95Ms, 120);
    assert.equal(activity.withinSlo, true);

    // Pushing an additional outlier bumps p95 over 1500ms budget
    recordRouteLatency("/api/v1/activity", 2600, env);
    const breached = getLatencySloSnapshot(env).routes.find(
      (r) => r.route === "/api/v1/activity",
    );
    assert.equal(breached?.p95Ms, 2400);
    assert.equal(breached?.withinSlo, false);
  });

  it("acts as a cheap no-op in fixture mode unless explicitly enabled", () => {
    const fixtureEnv = { LUMENMAP_DATA_SOURCE: "fixture" };
    assert.equal(isLatencySloEnabled(fixtureEnv), false);
    recordRouteLatency("/api/health", 50, fixtureEnv);
    const snap = getLatencySloSnapshot(fixtureEnv);
    assert.equal(snap.enabled, false);
    assert.equal(snap.routes.length, 0);
  });
});
