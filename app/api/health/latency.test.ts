import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  recordRouteTiming,
  resetLatencySlo,
} from "@/lib/telemetry/latency-slo";

describe("GET /api/health latency SLO summary", () => {
  const previous = {
    source: process.env.LUMENMAP_DATA_SOURCE,
    flag: process.env.LUMENMAP_LATENCY_SLO,
  };

  beforeEach(() => {
    resetLatencySlo();
    delete process.env.LUMENMAP_LATENCY_SLO;
    delete process.env.LUMENMAP_DATA_SOURCE;
  });

  afterEach(() => {
    resetLatencySlo();
    if (previous.source === undefined) delete process.env.LUMENMAP_DATA_SOURCE;
    else process.env.LUMENMAP_DATA_SOURCE = previous.source;
    if (previous.flag === undefined) delete process.env.LUMENMAP_LATENCY_SLO;
    else process.env.LUMENMAP_LATENCY_SLO = previous.flag;
  });

  it("omits the latency summary in fixture mode by default", async () => {
    process.env.LUMENMAP_DATA_SOURCE = "fixture";
    recordRouteTiming("/api/v1/activity", 80);
    const { GET } = await import("./route");
    const response = await GET(
      new Request("http://localhost/api/health?type=readiness"),
    );
    const body = (await response.json()) as { latency?: unknown };
    assert.equal(body.latency, undefined);
  });

  it("includes p50/p95 for key routes when tracking is enabled", async () => {
    process.env.LUMENMAP_DATA_SOURCE = "fixture";
    process.env.LUMENMAP_LATENCY_SLO = "1";
    for (const ms of [40, 50, 60, 70, 80]) {
      recordRouteTiming("/api/v1/activity", ms);
      recordRouteTiming("/api/v1/timeseries", ms + 10);
    }

    const { GET } = await import("./route");
    const response = await GET(
      new Request("http://localhost/api/health?type=readiness"),
    );
    const body = (await response.json()) as {
      latency: {
        enabled: boolean;
        routes: {
          "/api/v1/activity": { count: number; p50Ms: number; p95Ms: number };
          "/api/v1/timeseries": { count: number; p50Ms: number; p95Ms: number };
        };
      };
    };
    assert.equal(body.latency.enabled, true);
    assert.equal(body.latency.routes["/api/v1/activity"].count, 5);
    assert.equal(body.latency.routes["/api/v1/activity"].p50Ms, 60);
    assert.equal(body.latency.routes["/api/v1/activity"].p95Ms, 80);
    assert.equal(body.latency.routes["/api/v1/timeseries"].p50Ms, 70);
    assert.equal(body.latency.routes["/api/v1/timeseries"].p95Ms, 90);
  });
});
