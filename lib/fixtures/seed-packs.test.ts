import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildFixtureDataset } from "@/lib/hubble/fixture";
import {
  FIXTURE_SEED_PACKS,
  applyFixtureSeedPack,
  resolveFixturePack,
} from "./seed-packs";

describe("fixture seed packs registry", () => {
  it("switches KPIs and treemap totals deterministically between default and scf-remit", () => {
    const base = buildFixtureDataset("7d");
    const defaultPack = applyFixtureSeedPack(base, resolveFixturePack("default"));
    const remitPack = applyFixtureSeedPack(base, resolveFixturePack("scf-remit"));
    const defiPack = applyFixtureSeedPack(base, resolveFixturePack("defi-surge"));

    assert.equal(defaultPack.fixturePack, "default");
    assert.equal(remitPack.fixturePack, "scf-remit");
    assert.equal(remitPack.kpis.topCategory, "payments");
    assert.equal(remitPack.kpis.sorobanShare.value, 22);
    assert.notEqual(
      defaultPack.treemaps.events.value,
      remitPack.treemaps.events.value,
    );
    assert.equal(defiPack.kpis.sorobanShare.value, 78);
    assert.ok(Object.keys(FIXTURE_SEED_PACKS).length >= 3);
  });

  it("falls back to default with a warning when pack name is invalid", () => {
    const res = resolveFixturePack("non-existent-workshop");
    assert.equal(res.packId, "default");
    assert.equal(res.fellBack, true);
    assert.ok(res.warning?.includes("non-existent-workshop"));
  });

  it("reads LUMENMAP_FIXTURE_PACK from env when query param omitted", () => {
    const res = resolveFixturePack(null, { LUMENMAP_FIXTURE_PACK: "nft-drop" });
    assert.equal(res.packId, "nft-drop");
    assert.equal(res.fellBack, false);
  });
});
