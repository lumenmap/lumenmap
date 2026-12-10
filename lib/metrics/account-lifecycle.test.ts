import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildAccountLifecycleSpotlight,
  classifyAccountLifecycleOp,
  extractAccountLifecycleRowsFromTreemap,
} from "./account-lifecycle";
import {
  ACCOUNT_LIFECYCLE_FIXTURE_BUCKETS,
  ACCOUNT_LIFECYCLE_FIXTURE_ROWS,
} from "./account-lifecycle-fixture";

describe("account lifecycle spotlight mapper", () => {
  it("classifies create_account and account_merge op type ids and ignores others", () => {
    assert.equal(classifyAccountLifecycleOp("create_account"), "create");
    assert.equal(classifyAccountLifecycleOp("account_merge"), "merge");
    assert.equal(classifyAccountLifecycleOp("payment"), "ignore");
    assert.equal(classifyAccountLifecycleOp(undefined), "ignore");
  });

  it("builds fixture totals, net delta, consolidation ratio, and daily series", () => {
    const result = buildAccountLifecycleSpotlight(
      ACCOUNT_LIFECYCLE_FIXTURE_ROWS,
      ACCOUNT_LIFECYCLE_FIXTURE_BUCKETS,
    );
    assert.equal(result.status, "ready");
    if (result.status !== "ready") return;
    assert.equal(result.createCount, 6_000);
    assert.equal(result.mergeCount, 1_150);
    assert.equal(result.netDelta, 4_850);
    assert.equal(result.missingSubtypes.length, 0);
    assert.equal(result.buckets.length, 5);
  });

  it("soft-fails cleanly when subtypes are missing or rows are unavailable", () => {
    const missingAll = buildAccountLifecycleSpotlight(null);
    assert.equal(missingAll.status, "unavailable");

    const noSubtypes = buildAccountLifecycleSpotlight([{ type_string: "payment", op_count: 100 }]);
    assert.equal(noSubtypes.status, "unavailable");

    const partial = buildAccountLifecycleSpotlight([{ type_string: "create_account", op_count: 50 }]);
    assert.equal(partial.status, "ready");
    if (partial.status === "ready") {
      assert.deepEqual(partial.missingSubtypes, ["merge"]);
    }
  });

  it("extracts lifecycle rows from treemap hierarchy", () => {
    const extracted = extractAccountLifecycleRowsFromTreemap({
      name: "Events",
      children: [
        {
          name: "Payments",
          children: [
            { id: "create_account", name: "Create Account", value: 42 },
            { id: "account_merge", name: "Account Merge", value: 9 },
          ],
        },
      ],
    });
    assert.equal(extracted?.length, 2);
  });
});
