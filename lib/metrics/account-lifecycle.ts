import type { TreemapNode } from "@/lib/types";

export type AccountLifecycleKind = "create" | "merge";

export interface AccountLifecycleBucket {
  bucket: string;
  create: number;
  merge: number;
}

export type AccountLifecycleSpotlight =
  | {
      status: "ready";
      createCount: number;
      mergeCount: number;
      netDelta: number;
      consolidationRatio: number | null;
      presentSubtypes: AccountLifecycleKind[];
      missingSubtypes: AccountLifecycleKind[];
      buckets: AccountLifecycleBucket[];
    }
  | {
      status: "unavailable";
      reason: string;
    };

export function classifyAccountLifecycleOp(
  typeString: unknown,
): AccountLifecycleKind | "ignore" {
  if (typeString === "create_account") return "create";
  if (typeString === "account_merge") return "merge";
  return "ignore";
}

export function extractAccountLifecycleRowsFromTreemap(
  eventsRoot: TreemapNode | null | undefined,
): Array<{ type_string: string; op_count: number }> | null {
  if (!eventsRoot?.children) return null;
  const rows: Array<{ type_string: string; op_count: number }> = [];
  const walk = (node: TreemapNode) => {
    const id = node.id ?? node.meta?.id ?? node.name;
    const kind = classifyAccountLifecycleOp(id);
    if (kind !== "ignore") {
      const count = node.meta?.opCount ?? node.value ?? 0;
      if (typeof count === "number" && Number.isFinite(count) && count >= 0) {
        rows.push({ type_string: String(id), op_count: count });
      }
    }
    node.children?.forEach(walk);
  };
  walk(eventsRoot);
  return rows.length > 0 ? rows : null;
}

export function buildAccountLifecycleSpotlight(
  rows: unknown,
  bucketsInput?: unknown,
): AccountLifecycleSpotlight {
  if (!Array.isArray(rows)) {
    return {
      status: "unavailable",
      reason: "Account lifecycle operation subtypes are unavailable.",
    };
  }

  let createCount = 0;
  let mergeCount = 0;
  let hasCreate = false;
  let hasMerge = false;

  for (const item of rows) {
    if (!item || typeof item !== "object") continue;
    const row = item as { type_string?: unknown; type?: unknown; op_count?: unknown; count?: unknown };
    const kind = classifyAccountLifecycleOp(row.type_string ?? row.type);
    if (kind === "ignore") continue;
    const rawCount = row.op_count ?? row.count;
    if (typeof rawCount !== "number" || !Number.isFinite(rawCount) || rawCount < 0) {
      return {
        status: "unavailable",
        reason: "Account lifecycle operation counts are malformed.",
      };
    }
    if (kind === "create") {
      createCount += rawCount;
      hasCreate = true;
    } else {
      mergeCount += rawCount;
      hasMerge = true;
    }
  }

  if (!hasCreate && !hasMerge) {
    return {
      status: "unavailable",
      reason: "Neither create_account nor account_merge operations are present in this dataset.",
    };
  }

  const presentSubtypes: AccountLifecycleKind[] = [];
  const missingSubtypes: AccountLifecycleKind[] = [];
  if (hasCreate) presentSubtypes.push("create");
  else missingSubtypes.push("create");
  if (hasMerge) presentSubtypes.push("merge");
  else missingSubtypes.push("merge");

  const buckets: AccountLifecycleBucket[] = [];
  if (Array.isArray(bucketsInput)) {
    for (const item of bucketsInput) {
      if (!item || typeof item !== "object") continue;
      const b = item as { bucket?: unknown; create?: unknown; merge?: unknown };
      if (
        typeof b.bucket === "string" &&
        typeof b.create === "number" &&
        Number.isFinite(b.create) &&
        b.create >= 0 &&
        typeof b.merge === "number" &&
        Number.isFinite(b.merge) &&
        b.merge >= 0
      ) {
        buckets.push({ bucket: b.bucket, create: b.create, merge: b.merge });
      }
    }
  }

  return {
    status: "ready",
    createCount,
    mergeCount,
    netDelta: createCount - mergeCount,
    consolidationRatio: createCount > 0 ? mergeCount / createCount : null,
    presentSubtypes,
    missingSubtypes,
    buckets,
  };
}
