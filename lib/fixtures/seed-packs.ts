import type { ActivityDataset, TreemapNode } from "@/lib/types";

export type FixturePackId = "default" | "scf-remit" | "defi-surge" | "nft-drop";

export interface FixtureSeedPackSpec {
  id: FixturePackId;
  label: string;
  description: string;
  kpis: {
    totalOps: number;
    sorobanShare: number;
    topCategory: string;
    activeContracts: number;
    activeWallets: number;
    activeDestinationAccounts: number;
  };
  categoryMultipliers: Record<string, number>;
}

export const FIXTURE_SEED_PACKS: Record<FixturePackId, FixtureSeedPackSpec> = {
  default: {
    id: "default",
    label: "Default Ecosystem Mix",
    description:
      "Balanced baseline of Soroban contracts, classic payments, and DEX orderbook activity.",
    kpis: {
      totalOps: 860_000,
      sorobanShare: 51,
      topCategory: "soroban",
      activeContracts: 2,
      activeWallets: 1_500,
      activeDestinationAccounts: 1_200,
    },
    categoryMultipliers: {},
  },
  "scf-remit": {
    id: "scf-remit",
    label: "SCF Remittance & Corridors Demo",
    description:
      "Cross-border remittance scenario highlighting payment & anchor corridors over smart-contract volume.",
    kpis: {
      totalOps: 940_000,
      sorobanShare: 22,
      topCategory: "payments",
      activeContracts: 4,
      activeWallets: 8_400,
      activeDestinationAccounts: 7_900,
    },
    categoryMultipliers: {
      payments: 2.6,
      soroban: 0.45,
      defi: 0.65,
    },
  },
  "defi-surge": {
    id: "defi-surge",
    label: "DeFi & AMM Surge",
    description:
      "High-intensity Soroban smart-contract swap and liquidity-pool workshop scenario.",
    kpis: {
      totalOps: 1_320_000,
      sorobanShare: 78,
      topCategory: "soroban",
      activeContracts: 18,
      activeWallets: 3_600,
      activeDestinationAccounts: 2_100,
    },
    categoryMultipliers: {
      soroban: 2.1,
      defi: 1.5,
      payments: 0.7,
    },
  },
  "nft-drop": {
    id: "nft-drop",
    label: "Workshop NFT Mint Scenario",
    description:
      "Workshop drop scenario spotlighting contract mint invocations and bursty new wallet onboarding.",
    kpis: {
      totalOps: 520_000,
      sorobanShare: 64,
      topCategory: "soroban",
      activeContracts: 6,
      activeWallets: 6_200,
      activeDestinationAccounts: 4_800,
    },
    categoryMultipliers: {
      soroban: 1.4,
      payments: 1.1,
    },
  },
};

export interface FixturePackResolution {
  packId: FixturePackId;
  pack: FixtureSeedPackSpec;
  fellBack: boolean;
  warning: string | null;
}

export function isFixturePackId(value: string | null | undefined): value is FixturePackId {
  return Boolean(value && Object.prototype.hasOwnProperty.call(FIXTURE_SEED_PACKS, value));
}

export function resolveFixturePack(
  requested?: string | null,
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): FixturePackResolution {
  const raw = (requested ?? env.LUMENMAP_FIXTURE_PACK ?? "").trim().toLowerCase();
  if (!raw) {
    return {
      packId: "default",
      pack: FIXTURE_SEED_PACKS.default,
      fellBack: false,
      warning: null,
    };
  }
  if (isFixturePackId(raw)) {
    return {
      packId: raw,
      pack: FIXTURE_SEED_PACKS[raw],
      fellBack: false,
      warning: null,
    };
  }
  return {
    packId: "default",
    pack: FIXTURE_SEED_PACKS.default,
    fellBack: true,
    warning: `Unknown fixture pack "${raw}"; fell back to default fixture dataset.`,
  };
}

function scaleTreemapNode<T extends TreemapNode>(
  node: T,
  multipliers: Record<string, number>,
): T {
  const cat = node.meta?.category;
  const mult = cat ? (multipliers[cat] ?? 1) : 1;
  const scaledChildren = node.children?.map((child) =>
    scaleTreemapNode(child, multipliers),
  );
  const nextValue =
    scaledChildren && scaledChildren.length > 0
      ? scaledChildren.reduce((sum, child) => sum + (child.value ?? 0), 0)
      : Math.max(0, Math.round((node.value ?? 0) * mult));

  return {
    ...node,
    value: nextValue,
    ...(scaledChildren ? { children: scaledChildren } : {}),
    ...(node.meta
      ? {
          meta: {
            ...node.meta,
            opCount: nextValue,
          },
        }
      : {}),
  };
}

export function applyFixtureSeedPack(
  dataset: ActivityDataset,
  resolution: FixturePackResolution,
): ActivityDataset & { fixturePack: FixturePackId; fixturePackWarning?: string } {
  const { packId, pack, warning } = resolution;
  if (packId === "default") {
    return {
      ...dataset,
      fixturePack: packId,
      ...(warning ? { fixturePackWarning: warning } : {}),
    };
  }

  const nextEvents = scaleTreemapNode(dataset.treemaps.events, pack.categoryMultipliers);
  const nextActors = scaleTreemapNode(dataset.treemaps.actors, pack.categoryMultipliers);

  return {
    ...dataset,
    kpis: {
      ...dataset.kpis,
      totalOps: { ...dataset.kpis.totalOps, value: pack.kpis.totalOps },
      sorobanShare: { ...dataset.kpis.sorobanShare, value: pack.kpis.sorobanShare },
      topCategory: pack.kpis.topCategory,
      activeContracts: {
        ...dataset.kpis.activeContracts,
        value: pack.kpis.activeContracts,
      },
      activeWallets: {
        ...dataset.kpis.activeWallets,
        value: pack.kpis.activeWallets,
      },
      activeDestinationAccounts: {
        ...dataset.kpis.activeDestinationAccounts,
        value: pack.kpis.activeDestinationAccounts,
      },
    },
    treemaps: {
      ...dataset.treemaps,
      events: nextEvents,
      actors: nextActors,
    },
    fixturePack: packId,
    ...(warning ? { fixturePackWarning: warning } : {}),
  };
}
