import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calculateDelta,
  classifyDeltaDirection,
  formatBaselineLabel,
  validateBaselineSelection,
} from "./comparison";

describe("compare-periods URL baseline validation & deltas (#605)", () => {
  it("accepts prev for preset primary periods and distinct presets", () => {
    const prev = validateBaselineSelection("7d", "prev");
    assert.deepEqual(prev, { valid: true, baseline: "prev", warning: null });
    assert.equal(formatBaselineLabel("7d", "prev"), "Previous 7 Days");

    const cross = validateBaselineSelection("7d", "30d");
    assert.deepEqual(cross, { valid: true, baseline: "30d", warning: null });
  });

  it("rejects duplicate, custom, and unsupported baseline combinations", () => {
    const dup = validateBaselineSelection("7d", "7d");
    assert.equal(dup.valid, false);
    assert.ok(dup.warning?.includes("matches primary"));

    const customPrev = validateBaselineSelection(
      "custom:2026-01-01:2026-01-07",
      "prev",
    );
    assert.equal(customPrev.valid, false);

    const bogus = validateBaselineSelection("7d", "yearly");
    assert.equal(bogus.valid, false);
  });

  it("computes delta magnitude, percentage, and non-color-only direction", () => {
    assert.deepEqual(calculateDelta(100, 125), { absolute: 25, percent: 25 });
    assert.deepEqual(calculateDelta(0, 50), { absolute: 50, percent: null });
    assert.equal(classifyDeltaDirection(25), "up");
    assert.equal(classifyDeltaDirection(-5), "down");
    assert.equal(classifyDeltaDirection(0), "flat");
  });
});
