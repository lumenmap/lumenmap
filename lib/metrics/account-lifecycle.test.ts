import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildAccountLifecycle } from "./account-lifecycle";

describe("account lifecycle operation mapping", () => {
  it("maps only exact Hubble type_string identifiers", () => {
    assert.deepEqual(buildAccountLifecycle([
      { type_string: "create_account", op_count: 12 },
      { type_string: "account_merge", op_count: 4 },
      { type_string: "payment", op_count: 100 },
      { type_string: "createAccount", op_count: 99 },
    ]), { created: 12, merged: 4 });
  });

  it("keeps absent subtypes unavailable and preserves an observed zero", () => {
    assert.deepEqual(buildAccountLifecycle([]), { created: null, merged: null });
    assert.deepEqual(buildAccountLifecycle([
      { type_string: "create_account", op_count: 0 },
    ]), { created: 0, merged: null });
  });
});
