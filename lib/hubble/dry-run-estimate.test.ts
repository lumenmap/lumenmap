import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  HEAVY_CUSTOM_RANGE_DAYS,
  estimateCustomRangeDryRun,
  formatBytesHuman,
} from "./dry-run-estimate";

describe("BigQuery dry-run custom range gate", () => {
  it("skips dry-run check cleanly when range is within heavy threshold", async () => {
    const start = new Date("2026-10-01T00:00:00.000Z");
    const end = new Date("2026-10-08T23:59:59.999Z");
    let called = false;

    const result = await estimateCustomRangeDryRun({
      start,
      end,
      dryRunRunner: async () => {
        called = true;
        return 5_000_000_000;
      },
    });

    assert.equal(called, false);
    assert.equal(result.heavyRange, false);
    assert.equal(result.requiresConfirm, false);
    assert.ok(result.spanDays <= HEAVY_CUSTOM_RANGE_DAYS);
  });

  it("triggers confirmation warning with formatted estimate and soft limit when dry-run exceeds budget", async () => {
    const start = new Date("2026-09-01T00:00:00.000Z");
    const end = new Date("2026-10-01T23:59:59.999Z");

    const result = await estimateCustomRangeDryRun({
      start,
      end,
      softLimitBytes: 1_073_741_824, // 1.00 GB
      dryRunRunner: async () => 2_500_000_000, // ~2.33 GB
    });

    assert.equal(result.heavyRange, true);
    assert.equal(result.requiresConfirm, true);
    assert.equal(result.source, "bigquery_dry_run");
    assert.ok(result.warning?.includes("2.33 GB"));
    assert.ok(result.warning?.includes("1.00 GB"));
  });

  it("uses deterministic mocked estimate in fixture mode and formats sizes", async () => {
    const start = new Date("2026-09-01T00:00:00.000Z");
    const end = new Date("2026-09-25T23:59:59.999Z");

    const result = await estimateCustomRangeDryRun({
      start,
      end,
      env: { LUMENMAP_DATA_SOURCE: "fixture" },
      softLimitBytes: 1_073_741_824,
    });

    assert.equal(result.source, "fixture");
    assert.equal(result.requiresConfirm, true);
    assert.equal(formatBytesHuman(1_048_576), "1.0 MB");
  });
});
