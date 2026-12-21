import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  estimateActivityBytes,
  getActivityEstimateSoftLimit,
  requiresActivityEstimate,
} from "./activity-estimate";

describe("activity estimate gate", () => {
  test("estimates only ranges longer than seven days", () => {
    assert.equal(requiresActivityEstimate("7d"), false);
    assert.equal(requiresActivityEstimate("30d"), true);
    assert.equal(requiresActivityEstimate("custom:2026-01-01:2026-01-07"), false);
    assert.equal(requiresActivityEstimate("custom:2026-01-01:2026-01-08"), true);
  });

  test("uses a bounded, configurable soft limit", () => {
    const old = process.env.BIGQUERY_CUSTOM_RANGE_SOFT_LIMIT_BYTES;
    try {
      process.env.BIGQUERY_CUSTOM_RANGE_SOFT_LIMIT_BYTES = "1024";
      assert.equal(getActivityEstimateSoftLimit(), 1024);
      process.env.BIGQUERY_CUSTOM_RANGE_SOFT_LIMIT_BYTES = "-1";
      assert.equal(getActivityEstimateSoftLimit(), 5 * 1024 ** 3);
    } finally {
      if (old === undefined) delete process.env.BIGQUERY_CUSTOM_RANGE_SOFT_LIMIT_BYTES;
      else process.env.BIGQUERY_CUSTOM_RANGE_SOFT_LIMIT_BYTES = old;
    }
  });

  test("sums mocked dry runs and caches an estimate for the same window", async () => {
    const period = "custom:2026-02-01:2026-02-15" as const;
    let calls = 0;
    const dryRun = async (sql: string, params: Record<string, unknown>) => {
      calls++;
      assert.match(sql, /SELECT|WITH/i);
      if ("start" in params) assert.equal(params.start, "2026-02-01T00:00:00.000Z");
      return 1024;
    };
    const estimate = await estimateActivityBytes(period, "live", undefined, dryRun);
    assert.ok(calls >= 18);
    assert.equal(estimate, calls * 1024);
    assert.equal(await estimateActivityBytes(period, "live", undefined, dryRun), estimate);
    assert.equal(calls, estimate / 1024);
  });

  test("fixture estimates need no BigQuery dry run", async () => {
    const estimate = await estimateActivityBytes("custom:2026-03-01:2026-03-30", "fixture", undefined, async () => {
      throw new Error("fixture must not use BigQuery");
    });
    assert.equal(estimate, 30 * 100 * 1024 ** 2);
  });
});
