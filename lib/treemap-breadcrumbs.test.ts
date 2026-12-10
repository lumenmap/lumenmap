import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildBreadcrumbSegments,
  normalizeDrillPath,
  resolveJumpPath,
} from "./treemap-breadcrumbs";
import type { TreemapNode } from "./types";

const DEEP_TREE: TreemapNode = {
  name: "All Activity",
  value: 1000,
  children: [
    {
      name: "Soroban",
      value: 700,
      children: [
        {
          name: "AMM",
          value: 450,
          children: [
            {
              name: "SwapPool",
              value: 300,
              children: [{ name: "swap()", value: 200 }],
            },
            { name: "DepositPool", value: 150 },
          ],
        },
        { name: "Oracle", value: 250 },
      ],
    },
    { name: "Payments", value: 300 },
  ],
};

describe("treemap-breadcrumbs jump-to-level helpers (#564)", () => {
  it("builds clickable segments across >=3 drill depth levels", () => {
    const soroban = DEEP_TREE.children![0];
    const amm = soroban.children![0];
    const swapPool = amm.children![0];

    const segments = buildBreadcrumbSegments(DEEP_TREE, [soroban, amm, swapPool]);
    assert.deepEqual(
      segments.map((s) => ({
        name: s.name,
        level: s.level,
        pathIndex: s.pathIndex,
        isCurrent: s.isCurrent,
      })),
      [
        { name: "All Activity", level: 0, pathIndex: -1, isCurrent: false },
        { name: "Soroban", level: 1, pathIndex: 0, isCurrent: false },
        { name: "AMM", level: 2, pathIndex: 1, isCurrent: false },
        { name: "SwapPool", level: 3, pathIndex: 2, isCurrent: true },
      ],
    );
  });

  it("jumps directly to an intermediate level or resets to root", () => {
    const soroban = DEEP_TREE.children![0];
    const amm = soroban.children![0];
    const swapPool = amm.children![0];
    const deepPath = [soroban, amm, swapPool];

    const jumpLevel1 = resolveJumpPath(DEEP_TREE, deepPath, 0);
    assert.equal(jumpLevel1.level, 1);
    assert.equal(jumpLevel1.targetNode.name, "Soroban");
    assert.deepEqual(jumpLevel1.nextPath.map((n) => n.name), ["Soroban"]);

    const jumpRoot = resolveJumpPath(DEEP_TREE, deepPath, -1);
    assert.equal(jumpRoot.level, 0);
    assert.equal(jumpRoot.targetNode.name, "All Activity");
    assert.deepEqual(jumpRoot.nextPath, []);
  });

  it("soft-fails invalid or stale paths to the nearest valid ancestor", () => {
    const soroban = DEEP_TREE.children![0];
    const staleChild: TreemapNode = { name: "DeletedContract", value: 10 };

    const normalized = normalizeDrillPath(DEEP_TREE, [soroban, staleChild]);
    assert.deepEqual(normalized.map((n) => n.name), ["Soroban"]);

    const jumped = resolveJumpPath(DEEP_TREE, [soroban, staleChild], 5);
    assert.equal(jumped.level, 1);
    assert.equal(jumped.targetNode.name, "Soroban");
  });
});
