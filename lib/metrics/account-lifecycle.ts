import type { AccountLifecycle, CategoryRow } from "@/lib/types";

/** Count exact Hubble operation subtypes; absent rows remain unavailable. */
export function buildAccountLifecycle(rows: CategoryRow[]): AccountLifecycle {
  const counts: AccountLifecycle = { created: null, merged: null };
  for (const row of rows) {
    if (row.type_string === "create_account") {
      counts.created = (counts.created ?? 0) + row.op_count;
    } else if (row.type_string === "account_merge") {
      counts.merged = (counts.merged ?? 0) + row.op_count;
    }
  }
  return counts;
}
