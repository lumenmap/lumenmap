import assert from "node:assert/strict";
import { test } from "node:test";
import { searchIdError, validSearchId } from "./strkey";

// Encoded with the Stellar SDK from 32 or 40 bytes of 0x0c.
for (const id of [
  "GAGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYXH2",
  "MAGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBRWNW",
  "CAGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAYDAMBQGAZTCD",
]) {
  test(`checks the full ${id[0]} identifier`, () => {
    assert.equal(validSearchId(id), true);
    assert.equal(searchIdError(" " + id), null);
    for (const bad of [id.slice(0, -1), id.slice(0, -1) + "A", id.replace("Y", "0"), id.toLowerCase()]) {
      assert.match(searchIdError(bad)!, /Invalid Stellar ID/);
    }
  });
}
test("ordinary text is searchable but is not an identifier", () => {
  assert.equal(validSearchId("garbage"), false);
  assert.equal(searchIdError("Circle"), null);
});
