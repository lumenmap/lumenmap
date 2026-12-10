import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isLabsGalleryEnabled } from "./feature-flag";

describe("/labs gallery feature flag", () => {
  it("returns false (404 gate) in production by default or when explicitly disabled", () => {
    assert.equal(
      isLabsGalleryEnabled({
        nodeEnv: "production",
        dataSource: "hubble",
        envFlag: undefined,
      }),
      false,
    );
    assert.equal(
      isLabsGalleryEnabled({
        nodeEnv: "development",
        dataSource: "fixture",
        envFlag: "false",
      }),
      false,
    );
  });

  it("enables the route when LUMENMAP_ENABLE_LABS=true or in fixture mode", () => {
    assert.equal(
      isLabsGalleryEnabled({
        nodeEnv: "production",
        dataSource: "hubble",
        envFlag: "true",
      }),
      true,
    );
    assert.equal(
      isLabsGalleryEnabled({
        nodeEnv: "test",
        dataSource: "fixture",
        envFlag: undefined,
      }),
      true,
    );
  });
});
