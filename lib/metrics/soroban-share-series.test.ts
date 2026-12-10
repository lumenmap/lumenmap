import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  SOROBAN_SHARE_SERIES_FIXTURE,
  buildSorobanShareSeries,
} from "./soroban-share-series";

describe("Soroban vs classic share series builder", () => {
  it("computes Soroban and classic shares across fixture buckets", () => {
    const series = buildSorobanShareSeries(SOROBAN_SHARE_SERIES_FIXTURE);
    assert.equal(series.points.length, 5);
    assert.equal(series.sorobanSharePercent[0], 32);
    assert.equal(series.classicSharePercent[0], 68);
    assert.ok(series.latest);
    assert.equal(series.latest.sorobanShare, 45);
    assert.equal(series.latest.classicShare, 55);
    assert.ok(series.accessibleSummary.includes("45.0% Soroban"));
    assert.ok(series.accessibleSummary.includes("55.0% classic"));
  });

  it("handles zero-operation buckets and derives classic from operations minus soroban", () => {
    const series = buildSorobanShareSeries([
      { timestamp: "2026-10-01T00:00:00Z", operations: 0, transactions: 0, sorobanOperations: 0 },
      { timestamp: "2026-10-02T00:00:00Z", operations: 200, transactions: 50, sorobanOperations: 50 },
    ]);
    assert.equal(series.sorobanSharePercent[0], 0);
    assert.equal(series.classicSharePercent[0], 0);
    assert.equal(series.sorobanSharePercent[1], 25);
    assert.equal(series.classicSharePercent[1], 75);
  });

  it("soft-fails safely on empty or missing buckets", () => {
    assert.equal(buildSorobanShareSeries([]).latest, null);
    assert.equal(buildSorobanShareSeries(undefined).points.length, 0);
  });
});
