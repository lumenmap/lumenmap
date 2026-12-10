import type { AccountLifecycleBucket } from "@/lib/metrics/account-lifecycle";

export const ACCOUNT_LIFECYCLE_FIXTURE_ROWS = [
  { type_string: "create_account", op_count: 6_000 },
  { type_string: "account_merge", op_count: 1_150 },
];

export const ACCOUNT_LIFECYCLE_FIXTURE_BUCKETS: AccountLifecycleBucket[] = [
  { bucket: "2026-10-01", create: 1_100, merge: 190 },
  { bucket: "2026-10-02", create: 1_250, merge: 210 },
  { bucket: "2026-10-03", create: 1_180, merge: 240 },
  { bucket: "2026-10-04", create: 1_210, merge: 250 },
  { bucket: "2026-10-05", create: 1_260, merge: 260 },
];
