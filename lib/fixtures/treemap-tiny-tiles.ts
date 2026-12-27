import type { TreemapNode } from "@/lib/types";

/**
 * Deterministic treemap with a long tail of very small tiles (issue #703).
 *
 * Two dominant entities take most of the area and the remaining entities have
 * long names and tiny values, so at any realistic chart size most tiles fall
 * under the label threshold. Used by the label collision tests.
 */
const LONG_TAIL_NAMES = [
  "Stellar Development Foundation Treasury",
  "Aquarius Liquidity Rewards Distributor",
  "Soroswap Aggregator Router v2",
  "Blend Capital Backstop Pool",
  "MoneyGram Access Settlement",
  "Ultra Capital Yield Vault",
  "Phoenix DeFi Hub Multihop",
  "Reflector Oracle Price Feed",
  "FxDAO Stable Vault Manager",
  "Lumenswap Rewards Escrow",
  "Script3 Governance Timelock",
  "Allbridge Core Bridge Pool",
] as const;

export const TREEMAP_TINY_TILES_FIXTURE: TreemapNode = {
  id: "root",
  name: "Network Activity",
  value: 10_000 + 6_000 + LONG_TAIL_NAMES.length * 12,
  meta: { type: "root" },
  children: [
    {
      id: "dominant-a",
      name: "Dominant Protocol",
      value: 10_000,
      meta: { type: "entity", category: "soroban", opCount: 10_000 },
    },
    {
      id: "dominant-b",
      name: "Second Protocol",
      value: 6_000,
      meta: { type: "entity", category: "payments", opCount: 6_000 },
    },
    ...LONG_TAIL_NAMES.map(
      (name, index): TreemapNode => ({
        id: `tail-${index}`,
        name,
        value: 12,
        meta: { type: "entity", category: "other", opCount: 12 },
      }),
    ),
  ],
};

/** Tile sizes (width, height) spanning hidden, truncated and roomy cases. */
export const TINY_TILE_SIZES: ReadonlyArray<readonly [number, number]> = [
  [8, 8],
  [24, 16],
  [40, 24],
  [56, 30],
  [73, 45],
  [90, 60],
  [111, 65],
  [131, 90],
  [160, 120],
  [320, 200],
];
