import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { estimateXlmFeeBurn, formatXlmAmount, STROOPS_PER_XLM } from "./fee-burn";
import type { FeePressure } from "@/lib/network-fee-pressure";

const baseFeePressure: FeePressure = {
  period: "1d",
  granularity: "hour",
  source: "fixture",
  classic: [
    { timestamp: "2026-10-01T00:00:00.000Z", stroops: 100 },
    { timestamp: "2026-10-01T01:00:00.000Z", stroops: 200 },
  ],
  soroban: [
    { timestamp: "2026-10-01T00:00:00.000Z", stroops: 20_000 },
    { timestamp: "2026-10-01T01:00:00.000Z", stroops: 30_000 },
  ],
};

const buckets = [
  {
    timestamp: "2026-10-01T00:00:00.000Z",
    label: "00:00",
    operations: 1_000,
    transactions: 500,
    sorobanOperations: 200,
  },
  {
    timestamp: "2026-10-01T01:00:00.000Z",
    label: "01:00",
    operations: 2_000,
    transactions: 1_000,
    sorobanOperations: 400,
  },
];

describe("XLM fee-burn estimator", () => {
  it("computes classic and soroban XLM burn estimates from aligned fee stats", () => {
    const res = estimateXlmFeeBurn({ feePressure: baseFeePressure, buckets });
    assert.equal(res.status, "ready");
    assert.equal(res.confidence, "estimated");
    assert.equal(res.coveredBuckets, 2);

    // Classic ops: 800 * 100 + 1600 * 200 = 80_000 + 320_000 = 400_000 stroops = 0.04 XLM
    assert.ok(Math.abs((res.classicXlm ?? 0) - 400_000 / STROOPS_PER_XLM) < 1e-12);
    // Soroban est txs: (500 * 0.2) * 20_000 + (1000 * 0.2) * 30_000 = 2_000_000 + 6_000_000 = 8_000_000 stroops = 0.8 XLM
    assert.ok(Math.abs((res.sorobanXlm ?? 0) - 8_000_000 / STROOPS_PER_XLM) < 1e-12);
    assert.ok(Math.abs((res.totalXlm ?? 0) - 0.84) < 1e-12);
    assert.equal(formatXlmAmount(0.84), "0.8400 XLM");
  });

  it("reports partial state cleanly without inventing missing Soroban fee series", () => {
    const res = estimateXlmFeeBurn({
      feePressure: { ...baseFeePressure, soroban: null },
      buckets,
    });
    assert.equal(res.status, "partial");
    assert.equal(res.confidence, "partial");
    assert.equal(res.sorobanXlm, null);
    assert.ok((res.classicXlm ?? 0) > 0);
    assert.ok(res.caveats.some((c) => c.includes("Soroban")));
  });

  it("soft-fails cleanly when fee stats or buckets are missing", () => {
    const missing = estimateXlmFeeBurn({ feePressure: null, buckets });
    assert.equal(missing.status, "unavailable");
    assert.equal(missing.totalXlm, null);

    const noSeries = estimateXlmFeeBurn({
      feePressure: { ...baseFeePressure, classic: null, soroban: null },
      buckets,
    });
    assert.equal(noSeries.status, "unavailable");
    assert.equal(noSeries.confidence, "unavailable");
  });
});
