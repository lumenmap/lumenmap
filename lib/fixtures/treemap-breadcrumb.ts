import type { TreemapNode } from "@/lib/types";

/**
 * Deterministic treemap used by breadcrumb jump tests (issue #564).
 *
 * Depths below the root:
 * 1. Soroban Contracts
 * 2. transfer
 * 3. Soroswap
 * 4. Pool
 *
 * That covers the acceptance requirement of a fixture with at least three
 * drill levels so a jump can skip an intermediate ancestor.
 */
export const TREEMAP_BREADCRUMB_FIXTURE: TreemapNode = {
  id: "root",
  name: "Network Activity",
  value: 300,
  meta: { type: "root", opCount: 300 },
  children: [
    {
      id: "soroban",
      name: "Soroban Contracts",
      value: 200,
      meta: {
        type: "category",
        category: "soroban",
        opCount: 200,
        childCount: 1,
      },
      children: [
        {
          id: "transfer",
          name: "transfer",
          value: 120,
          meta: {
            type: "entity",
            category: "soroban",
            opCount: 120,
            eventType: "transfer",
            childCount: 1,
          },
          children: [
            {
              id: "soroswap",
              name: "Soroswap",
              value: 80,
              meta: {
                type: "contract",
                category: "soroban",
                opCount: 80,
                id: "soroswap",
                childCount: 1,
              },
              children: [
                {
                  id: "pool",
                  name: "Pool",
                  value: 40,
                  meta: {
                    type: "entity",
                    category: "soroban",
                    opCount: 40,
                    id: "pool",
                  },
                },
              ],
            },
            {
              id: "router",
              name: "Soroswap Router",
              value: 40,
              meta: {
                type: "contract",
                category: "soroban",
                opCount: 40,
                id: "router",
              },
            },
          ],
        },
      ],
    },
    {
      id: "payments",
      name: "Payments",
      value: 100,
      meta: {
        type: "category",
        category: "payments",
        opCount: 100,
        childCount: 1,
      },
      children: [
        {
          id: "payment",
          name: "payment",
          value: 100,
          meta: {
            type: "entity",
            category: "payments",
            opCount: 100,
            eventType: "payment",
          },
        },
      ],
    },
  ],
};

/** Walk the fixture by node id and return the matching drill path. */
export function breadcrumbFixturePath(ids: string[]): TreemapNode[] {
  const resolved: TreemapNode[] = [];
  let current: TreemapNode = TREEMAP_BREADCRUMB_FIXTURE;

  for (const id of ids) {
    const child = current.children?.find((node) => node.id === id);
    if (!child) {
      throw new Error(`Missing fixture node: ${id}`);
    }
    resolved.push(child);
    current = child;
  }

  return resolved;
}
