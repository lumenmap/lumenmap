import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeOpsPerActiveWallet,
  formatOpsPerActiveWallet,
} from "./ops-per-wallet";

describe("ops-per-active-wallet productivity KPI", () => {
  it("computes operations divided by active wallets", () => {
    const result = computeOpsPerActiveWallet(12_500, 1_000);
    assert.deepEqual(result, { available: true, value: 12.5 });
    assert.equal(formatOpsPerActiveWallet(result.value!), "12.5 ops/wallet");
  });

  it("handles zero operations cleanly when wallets are positive", () => {
    const result = computeOpsPerActiveWallet(0, 50);
    assert.deepEqual(result, { available: true, value: 0 });
    assert.equal(formatOpsPerActiveWallet(0), "0.0 ops/wallet");
  });

  it("never divides by zero when active wallets is zero", () => {
    const result = computeOpsPerActiveWallet(500, 0);
    assert.equal(result.available, false);
    assert.equal(result.value, null);
  });

  it("soft-fails on missing, negative, or non-finite inputs", () => {
    for (const [ops, wallets] of [
      [null, 10],
      [100, null],
      [undefined, 10],
      [-5, 10],
      [100, -1],
      [Number.NaN, 10],
      [100, Number.POSITIVE_INFINITY],
    ] as const) {
      const result = computeOpsPerActiveWallet(ops, wallets);
      assert.equal(result.available, false);
      assert.equal(result.value, null);
    }
  });
});
