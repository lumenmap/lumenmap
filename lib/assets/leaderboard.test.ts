import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ASSET_LEADERBOARD_FIXTURE } from "./leaderboard-fixture";
import { rankAssetVolumes, sortLeaderboard } from "./leaderboard";

describe("asset volume leaderboard", () => {
  it("ranks eight assets and drops the unparseable amount", () => {
    const result = rankAssetVolumes(ASSET_LEADERBOARD_FIXTURE);
    assert.equal(result.status, "ready");
    if (result.status !== "ready") return;
    assert.equal(result.rows.length, 8);
    assert.equal(result.dropped, 1);
    assert.equal(result.rows[0].code, "XLM");
    assert.equal(result.rows[0].kind, "native");
    assert.equal(result.rows.find((row) => row.code === "yXLM")?.kind, "sac");
    assert.equal(result.rows.find((row) => row.code === "EURC")?.kind, "classic");
    const share = result.rows.reduce((sum, row) => sum + row.share, 0);
    assert.ok(Math.abs(share - 1) < 1e-9);
  });

  it("sorts by operation count without changing the parsed rows", () => {
    const result = rankAssetVolumes(ASSET_LEADERBOARD_FIXTURE);
    assert.equal(result.status, "ready");
    if (result.status !== "ready") return;
    const sorted = sortLeaderboard(result.rows, "opCount", "asc");
    assert.equal(sorted[0].opCount <= sorted[1].opCount, true);
    assert.equal(result.rows[0].code, "XLM");
  });

  it("maps every flag combination and leaves absent flags unknown", () => {
    const result = rankAssetVolumes(ASSET_LEADERBOARD_FIXTURE);
    assert.equal(result.status, "ready");
    if (result.status !== "ready") return;
    const flags = (code: string, issuer?: string) =>
      result.rows.find((row) => row.code === code && (!issuer || row.issuer === issuer))?.issuerFlags;
    assert.deepEqual(flags("USDC", "GUSDCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"), {
      authRequired: true,
      clawbackEnabled: true,
    });
    assert.deepEqual(flags("USDC", "GUSDC2AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"), {
      authRequired: true,
      clawbackEnabled: false,
    });
    assert.deepEqual(flags("EURC"), { authRequired: false, clawbackEnabled: true });
    assert.deepEqual(flags("AQUA"), { authRequired: false, clawbackEnabled: false });
    assert.equal(flags("BTC"), null);
    assert.equal(flags("XLM"), null);
    assert.equal(flags("yXLM"), null);
  });

  it("ignores malformed and inapplicable flags without dropping volume rows", () => {
    const result = rankAssetVolumes([
      { asset: { type: "issued", code: "ONE", issuer: "GONE" }, amount: "3", opCount: 1,
        issuerFlags: { authRequired: "true", clawbackEnabled: true } },
      { asset: { type: "issued", code: "TWO", issuer: "GTWO" }, amount: "2", opCount: 1,
        issuerFlags: { authRequired: "true", clawbackEnabled: 1 } },
      { asset: { type: "issued", code: "SAC", issuer: "CSAC" }, amount: "1", opCount: 1,
        issuerFlags: { authRequired: true, clawbackEnabled: true } },
    ]);
    assert.equal(result.status, "ready");
    if (result.status !== "ready") return;
    assert.equal(result.dropped, 0);
    assert.deepEqual(result.rows[0].issuerFlags, { authRequired: null, clawbackEnabled: true });
    assert.equal(result.rows[1].issuerFlags, null);
    assert.equal(result.rows[2].issuerFlags, null);
  });

  it("soft-fails when nothing can be parsed", () => {
    assert.equal(rankAssetVolumes(null).status, "unavailable");
    assert.equal(rankAssetVolumes([{ amount: "nope" }]).status, "unavailable");
  });
});
