import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  SELECTED_TILE_LABEL_MIN_HEIGHT,
  SELECTED_TILE_LABEL_MIN_WIDTH,
  TILE_LABEL_MIN_HEIGHT,
  TILE_LABEL_MIN_WIDTH,
  charactersThatFit,
  estimateTextWidth,
  planTileLabel,
  tileLabelWidth,
  truncateLabel,
} from "./treemap-labels";
import { TINY_TILE_SIZES, TREEMAP_TINY_TILES_FIXTURE } from "./fixtures/treemap-tiny-tiles";

const LONG_NAME = "Stellar Development Foundation Treasury";

describe("truncateLabel", () => {
  it("returns the text unchanged when it fits", () => {
    assert.deepEqual(truncateLabel("Blend", 200, 12), {
      text: "Blend",
      truncated: false,
    });
  });

  it("cuts to the available width and ends with an ellipsis", () => {
    const out = truncateLabel(LONG_NAME, 80, 12);
    assert.equal(out.truncated, true);
    assert.ok(out.text.endsWith("…"));
    assert.ok(out.text.length < LONG_NAME.length);
    assert.ok(estimateTextWidth(out.text, 12) <= 80);
  });

  it("returns an empty string when nothing readable fits", () => {
    assert.deepEqual(truncateLabel(LONG_NAME, 12, 12), {
      text: "",
      truncated: true,
    });
    assert.deepEqual(truncateLabel(LONG_NAME, 0, 12), {
      text: "",
      truncated: true,
    });
  });

  it("does not leave a trailing space before the ellipsis", () => {
    const out = truncateLabel("Aqua Network Rewards", 46, 12);
    assert.ok(!/\s…$/.test(out.text), out.text);
  });

  it("counts astral characters once and never splits them", () => {
    const out = truncateLabel("🚀🚀🚀🚀🚀🚀🚀🚀", 40, 12);
    assert.ok(!out.text.includes("\ufffd"));
    assert.equal(Array.from(out.text).at(-1), "…");
  });
});

describe("charactersThatFit", () => {
  it("is zero for non-positive or non-finite input", () => {
    assert.equal(charactersThatFit(0, 12), 0);
    assert.equal(charactersThatFit(-5, 12), 0);
    assert.equal(charactersThatFit(Number.NaN, 12), 0);
    assert.equal(charactersThatFit(100, 0), 0);
  });

  it("fits fewer characters at larger font sizes", () => {
    assert.ok(charactersThatFit(100, 14) < charactersThatFit(100, 10));
  });
});

describe("planTileLabel", () => {
  it("hides the label on tiles under the size threshold", () => {
    for (const [width, height] of [
      [TILE_LABEL_MIN_WIDTH, 200],
      [200, TILE_LABEL_MIN_HEIGHT],
      [20, 20],
      [0, 0],
    ]) {
      const plan = planTileLabel({ name: "Blend", width, height });
      assert.equal(plan.name, null, `${width}x${height}`);
      assert.equal(plan.showIdentity, false);
      assert.equal(plan.showValue, false);
    }
  });

  it("truncates a long name instead of overflowing the tile", () => {
    const width = 90;
    const plan = planTileLabel({ name: LONG_NAME, width, height: 60 });
    assert.ok(plan.name);
    assert.equal(plan.nameTruncated, true);
    assert.ok(
      estimateTextWidth(plan.name, plan.nameFontSize) <= tileLabelWidth(width),
    );
  });

  it("keeps the full name on roomy tiles", () => {
    const plan = planTileLabel({ name: "Blend", width: 240, height: 160 });
    assert.equal(plan.name, "Blend");
    assert.equal(plan.nameTruncated, false);
    assert.equal(plan.showValue, true);
  });

  it("keeps a truncated label on a small selected tile", () => {
    const size = { width: 56, height: 30 };
    assert.equal(planTileLabel({ name: LONG_NAME, ...size }).name, null);

    const plan = planTileLabel({ name: LONG_NAME, ...size, selected: true });
    assert.ok(plan.name);
    assert.ok(plan.name.endsWith("…"));
    assert.ok(
      estimateTextWidth(plan.name, plan.nameFontSize) <=
        tileLabelWidth(size.width),
    );
    // Only the name line: there is no room for the secondary lines.
    assert.equal(plan.showIdentity, false);
    assert.equal(plan.showValue, false);
  });

  it("hides even the selected label when the tile is too small to hold it", () => {
    const plan = planTileLabel({
      name: LONG_NAME,
      width: SELECTED_TILE_LABEL_MIN_WIDTH - 1,
      height: SELECTED_TILE_LABEL_MIN_HEIGHT,
      selected: true,
    });
    assert.equal(plan.name, null);
  });

  it("shows the identity and value lines only with room for them", () => {
    const base = { name: "Blend", hasIdentity: true };
    assert.equal(planTileLabel({ ...base, width: 100, height: 200 }).showIdentity, false);
    assert.equal(planTileLabel({ ...base, width: 200, height: 72 }).showIdentity, false);
    const roomy = planTileLabel({ ...base, width: 200, height: 200 });
    assert.equal(roomy.showIdentity, true);
    assert.equal(roomy.showValue, true);
    // With an identity line the value line needs more height.
    assert.equal(planTileLabel({ ...base, width: 200, height: 80 }).showValue, false);
    assert.equal(
      planTileLabel({ name: "Blend", width: 200, height: 80 }).showValue,
      true,
    );
  });

  it("appends the suffix only when name plus suffix fit", () => {
    const wide = planTileLabel({
      name: "Blend",
      width: 240,
      height: 60,
      nameSuffix: " · NEW",
    });
    assert.equal(wide.name, "Blend · NEW");

    const narrow = planTileLabel({
      name: LONG_NAME,
      width: 120,
      height: 60,
      nameSuffix: " · NEW",
    });
    assert.ok(narrow.name && !narrow.name.includes("NEW"));
  });

  it("never plans a label wider than the tile across the tiny-tile fixture", () => {
    const names = (TREEMAP_TINY_TILES_FIXTURE.children ?? []).map((n) => n.name);
    assert.ok(names.length >= 10);
    for (const name of names) {
      for (const [width, height] of TINY_TILE_SIZES) {
        for (const selected of [false, true]) {
          const plan = planTileLabel({ name, width, height, selected });
          if (plan.name === null) continue;
          assert.ok(
            estimateTextWidth(plan.name, plan.nameFontSize) <=
              tileLabelWidth(width),
            `${name} @ ${width}x${height} selected=${selected}: "${plan.name}"`,
          );
        }
      }
    }
  });
});
