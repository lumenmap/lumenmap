import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  PNG_EXPORT_PRESET_LIST,
  resolvePngExportDimensions,
} from "./export-presets";
import { generateSafeFilename } from "./export-utils";

describe("PNG export size presets", () => {
  it("produces three distinct dimensions for social, slide, and full-hd presets", () => {
    const results = PNG_EXPORT_PRESET_LIST.map((preset) =>
      resolvePngExportDimensions({
        presetId: preset.id,
        svgWidth: 800,
        svgHeight: 450,
        devicePixelRatio: 1,
      }),
    );

    for (const res of results) {
      assert.equal(res.ok, true);
    }
    const widths = new Set(results.map((r) => r.width));
    const heights = new Set(results.map((r) => r.height));
    assert.equal(widths.size, 3);
    assert.equal(heights.size, 3);
    assert.equal(results[0].width, 1200);
    assert.equal(results[1].width, 1600);
    assert.equal(results[2].width, 1920);
  });

  it("caps pixelRatio at 2 and soft-fails cleanly when canvas dimensions exceed memory threshold", () => {
    const dpr4 = resolvePngExportDimensions({
      presetId: "social",
      svgWidth: 800,
      svgHeight: 450,
      devicePixelRatio: 4,
    });
    assert.equal(dpr4.ok, true);
    assert.equal(dpr4.pixelRatio, 2);

    const tooLarge = resolvePngExportDimensions({
      presetId: "full-hd",
      svgWidth: 800,
      svgHeight: 450,
      devicePixelRatio: 2,
      maxPixels: 500_000,
    });
    assert.equal(tooLarge.ok, false);
    if (!tooLarge.ok) {
      assert.ok(tooLarge.error.includes("exceed safe canvas memory limits"));
    }
  });

  it("reflects preset slug in safe PNG export filename", () => {
    const name = generateSafeFilename(
      "lumenmap-treemap",
      "Events",
      "7d",
      "png",
      "20261001",
      "full-hd",
    );
    assert.equal(name, "lumenmap-treemap-events-7d-full-hd-20261001.png");
  });
});
