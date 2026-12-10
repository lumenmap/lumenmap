import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  METHODOLOGY_CHANGELOG,
  METHODOLOGY_VERSION,
  versionAnchorId,
} from "./methodology";

describe("methodology version changelog content lint", () => {
  it("documents at least two methodology versions starting with current METHODOLOGY_VERSION", () => {
    assert.ok(METHODOLOGY_CHANGELOG.length >= 2);
    assert.equal(METHODOLOGY_CHANGELOG[0].version, METHODOLOGY_VERSION);
  });

  it("enforces stable version anchors and required diff fields", () => {
    const seenAnchors = new Set<string>();
    for (const entry of METHODOLOGY_CHANGELOG) {
      assert.equal(entry.anchorId, versionAnchorId(entry.version));
      assert.match(entry.anchorId, /^version-[0-9]+-[0-9]+-[0-9]+$/);
      assert.equal(seenAnchors.has(entry.anchorId), false);
      seenAnchors.add(entry.anchorId);

      assert.ok(entry.releasedAt.length >= 10);
      assert.ok(entry.summary.length > 15);
      assert.ok(entry.changes.length >= 1);

      for (const change of entry.changes) {
        assert.ok(change.title.length > 0);
        assert.ok(change.previousRule.length > 10);
        assert.ok(change.currentRule.length > 10);
        assert.match(change.anchorHref, /^\/methodology#/);
      }
    }
  });
});
