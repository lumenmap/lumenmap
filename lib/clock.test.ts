import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { freezeClock, getNow, getNowMs, unfreezeClock } from "./clock";

describe("clock helper", () => {
  afterEach(() => {
    unfreezeClock();
  });

  it("returns the frozen instant from an ISO timestamp", () => {
    freezeClock("2026-06-15T12:00:00.000Z");
    assert.equal(getNowMs(), Date.parse("2026-06-15T12:00:00.000Z"));
    assert.equal(getNow().toISOString(), "2026-06-15T12:00:00.000Z");
  });

  it("returns the frozen instant from epoch milliseconds", () => {
    freezeClock(1_750_000_000_000);
    assert.equal(getNowMs(), 1_750_000_000_000);
  });

  it("throws on an unparseable instant", () => {
    assert.throws(() => freezeClock("not-a-date"), /invalid instant/);
  });

  it("restores the live clock after unfreeze", () => {
    freezeClock("2020-01-01T00:00:00.000Z");
    unfreezeClock();
    const before = Date.now();
    const now = getNowMs();
    const after = Date.now();
    assert.ok(now >= before && now <= after);
  });
});
