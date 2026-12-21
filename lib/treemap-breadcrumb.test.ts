import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  TREEMAP_BREADCRUMB_FIXTURE,
  breadcrumbFixturePath,
} from "./fixtures/treemap-breadcrumb";
import {
  breadcrumbTrail,
  drillPathsEqual,
  encodeJumpedDrillPath,
  formatBreadcrumbJumpAnnouncement,
  jumpAndResolveBreadcrumb,
  jumpToBreadcrumbIndex,
  resolveBreadcrumbPath,
} from "./treemap-breadcrumb";
import type { TreemapNode } from "./types";

const ROOT = TREEMAP_BREADCRUMB_FIXTURE;
const DEEP_PATH = breadcrumbFixturePath([
  "soroban",
  "transfer",
  "soroswap",
  "pool",
]);

describe("treemap breadcrumb jump", () => {
  it("covers at least three drill depths in the fixture", () => {
    assert.ok(DEEP_PATH.length >= 3);
    assert.equal(breadcrumbTrail(ROOT, DEEP_PATH).length, DEEP_PATH.length + 1);
    assert.deepEqual(
      breadcrumbTrail(ROOT, DEEP_PATH).map((node) => node.name),
      ["Network Activity", "Soroban Contracts", "transfer", "Soroswap", "Pool"],
    );
  });

  it("jumps to an intermediate breadcrumb depth", () => {
    const jumped = jumpToBreadcrumbIndex(DEEP_PATH, 2);
    assert.deepEqual(
      jumped.map((node) => node.name),
      ["Soroban Contracts", "transfer"],
    );
  });

  it("resets to the top level when jumping to the root crumb", () => {
    assert.deepEqual(jumpToBreadcrumbIndex(DEEP_PATH, 0), []);
    assert.deepEqual(jumpAndResolveBreadcrumb(ROOT, DEEP_PATH, 0), []);
    assert.equal(encodeJumpedDrillPath(ROOT, DEEP_PATH, 0), null);
  });

  it("encodes the URL drill path after a jump", () => {
    assert.equal(
      encodeJumpedDrillPath(ROOT, DEEP_PATH, 1),
      "soroban",
    );
    assert.equal(
      encodeJumpedDrillPath(ROOT, DEEP_PATH, 3),
      "soroban/transfer/soroswap",
    );
  });

  it("soft-fails an invalid path to the nearest valid ancestor", () => {
    const stale: TreemapNode[] = [
      ...breadcrumbFixturePath(["soroban", "transfer"]),
      { id: "missing-contract", name: "missing-contract" },
      { id: "also-missing", name: "also-missing" },
    ];
    const resolved = resolveBreadcrumbPath(ROOT, stale);
    assert.deepEqual(
      resolved.map((node) => node.name),
      ["Soroban Contracts", "transfer"],
    );
  });

  it("soft-fails a jump whose remaining suffix is no longer in the tree", () => {
    const staleCurrent: TreemapNode[] = [
      ...breadcrumbFixturePath(["soroban"]),
      { id: "removed-function", name: "removed-function" },
      { id: "removed-contract", name: "removed-contract" },
    ];
    const jumped = jumpAndResolveBreadcrumb(ROOT, staleCurrent, 2);
    assert.deepEqual(
      jumped.map((node) => node.name),
      ["Soroban Contracts"],
    );
  });

  it("treats paths with matching segments as equal", () => {
    const copy = DEEP_PATH.map((node) => ({ ...node }));
    assert.equal(drillPathsEqual(DEEP_PATH, copy), true);
    assert.equal(
      drillPathsEqual(DEEP_PATH, breadcrumbFixturePath(["soroban"])),
      false,
    );
  });

  it("formats an assistive-tech announcement for a breadcrumb jump", () => {
    const message = formatBreadcrumbJumpAnnouncement({
      nodeName: "transfer",
      level: 2,
      pathNames: ["Network Activity", "Soroban Contracts", "transfer"],
      childCount: 2,
      valueLabel: "120",
    });
    assert.match(message, /Navigated to transfer via breadcrumbs/);
    assert.match(message, /Level 2/);
    assert.match(
      message,
      /Current path: Network Activity > Soroban Contracts > transfer/,
    );
  });
});
