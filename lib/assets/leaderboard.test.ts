import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ASSET_LEADERBOARD_FIXTURE } from "./leaderboard-fixture";
import { getAssetFlagBadges, rankAssetVolumes, sortLeaderboard } from "./leaderboard";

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

  it("extracts authorization and clawback flags and soft-fails missing/invalid metadata", () => {
    const result = rankAssetVolumes([
      ...ASSET_LEADERBOARD_FIXTURE,
      {
        asset: { type: "issued", code: "MAL", issuer: "GMALAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" },
        amount: "10",
        opCount: 1,
        flags: { authRequired: "bad-value", clawbackEnabled: 123 },
      },
    ]);
    assert.equal(result.status, "ready");
    if (result.status !== "ready") return;

    const eurc = result.rows.find((r) => r.code === "EURC");
    assert.deepEqual(
      getAssetFlagBadges(eurc?.flags).map((b) => b.id),
      ["authRequired", "clawbackEnabled"],
    );

    const usdcPrimary = result.rows.find(
      (r) => r.code === "USDC" && r.volume === 800,
    );
    assert.deepEqual(
      getAssetFlagBadges(usdcPrimary?.flags).map((b) => b.id),
      ["clawbackEnabled"],
    );

    const aqua = result.rows.find((r) => r.code === "AQUA");
    assert.deepEqual(getAssetFlagBadges(aqua?.flags), []);

    const malformed = result.rows.find((r) => r.code === "MAL");
    assert.ok(malformed);
    assert.equal(malformed.flags, undefined);
    assert.deepEqual(getAssetFlagBadges(malformed.flags), []);
  });

  it("sorts by operation count without changing the parsed rows", () => {
    const result = rankAssetVolumes(ASSET_LEADERBOARD_FIXTURE);
    assert.equal(result.status, "ready");
    if (result.status !== "ready") return;
    const sorted = sortLeaderboard(result.rows, "opCount", "asc");
    assert.equal(sorted[0].opCount <= sorted[1].opCount, true);
    assert.equal(result.rows[0].code, "XLM");
  });

  it("soft-fails when nothing can be parsed", () => {
    assert.equal(rankAssetVolumes(null).status, "unavailable");
    assert.equal(rankAssetVolumes([{ amount: "nope" }]).status, "unavailable");
  });
});
