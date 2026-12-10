/**
 * Canonical metric methodology (v2.2.0).
 * Inline UI definitions link to these section ids via /methodology#<id>.
 */

export const METHODOLOGY_VERSION = "2.2.0";

export type MethodologySectionId =
  | "operations"
  | "transactions"
  | "payment-volume"
  | "liquidity-flow"
  | "claimable-velocity"
  | "tvl"
  | "active-accounts"
  | "active-destination-accounts"
  | "active-contracts"
  | "soroban-share"
  | "soroban-fees"
  | "network-fee-pressure"
  | "top-category"
  | "operation-categories"
  | "time-basis"
  | "hubble-freshness";

export interface MethodologySection {
  id: MethodologySectionId;
  title: string;
  summary: string;
  unit: string;
  aggregation: string;
  timeBasis: string;
  source: string;
  inclusions: string[];
  exclusions: string[];
  limitations: string[];
}

export const METHODOLOGY_SECTIONS: MethodologySection[] = [
  {
    id: "operations",
    title: "Operations",
    summary:
      "Count of Stellar operations closed in the selected period, grouped by operation type.",
    unit: "operations (count)",
    aggregation: "COUNT(*) of operations; dashboard totals sum type counts.",
    timeBasis:
      "Inclusive wall-clock period using the server period resolver (Today, last 7/30 days, or calendar month).",
    source:
      "`crypto-stellar.crypto_stellar_dbt.enriched_history_operations.type_string` filtered by `closed_at`.",
    inclusions: [
      "All operation types present in Hubble for the period",
      "Soroban and classic operations",
    ],
    exclusions: [
      "Failed or non-closed operations not present in the enriched closed-at feed",
      "Mempool / unconfirmed activity",
    ],
    limitations: [
      "This is not a transaction count; one transaction may contain multiple operations.",
      "Hubble batch lag can understate the most recent partial day.",
    ],
  },
  {
    id: "transactions",
    title: "Transactions",
    summary:
      "Count of distinct transactions that closed in the selected period. Not currently shown as a dashboard KPI.",
    unit: "transactions (count)",
    aggregation: "COUNT(DISTINCT transaction hash / id) over closed transactions.",
    timeBasis: "Same selected period bounds as operations.",
    source:
      "Hubble transaction / operation linkage tables (planned surface; not queried by the current KPI cards).",
    inclusions: ["Closed transactions in the period"],
    exclusions: [
      "Operations within a transaction are not counted here",
      "Unconfirmed submissions",
    ],
    limitations: [
      "Transaction count and operation count are different metrics and must not be compared as equivalents.",
      "Not exposed in the current dashboard UI.",
    ],
  },
  {
    id: "payment-volume",
    title: "Payment volume",
    summary:
      "Asset-denominated payment amounts moved in the period. Not currently shown as a dashboard KPI.",
    unit: "asset units (for example XLM or USDC), never a mixed-asset total without normalization",
    aggregation:
      "SUM of payment amounts per asset code/issuer. Cross-asset totals require an explicit FX normalization rule.",
    timeBasis: "Same selected period bounds as operations.",
    source: "Hubble payment amount fields on enriched payment operations (planned).",
    inclusions: ["Payment and path-payment style transfers when enabled"],
    exclusions: [
      "Non-payment operation types",
      "Unnormalized multi-asset rollups",
    ],
    limitations: [
      "LumenMap does not present a single cross-asset volume total without a documented normalization method.",
      "Not exposed in the current dashboard UI.",
    ],
  },
  {
    id: "liquidity-flow",
    title: "Path payments and DEX liquidity flow",
    summary:
      "A period summary of path-payment operations, classic DEX offer operations, and classic liquidity-pool operations, with a manage-offer / path-payment / related share split and asset-denominated path-payment amounts where Hubble fields permit.",
    unit: "operations (count), bucket shares, and separate native asset units",
    aggregation:
      "Path-payment, DEX offer, and liquidity-pool counts sum operation-category counts by documented operation type. The share split groups those counts into manage_offer, path_payment, and related buckets; shares are opCount / three-bucket total. Path-payment XLM and supported Circle USDC amounts are summed independently; they are never combined.",
    timeBasis: "Same selected period bounds as operations.",
    source:
      "`enriched_history_operations` operation categories and optional path-payment amount / route-path enrichments.",
    inclusions: [
      "Path payments: `path_payment_strict_receive`, `path_payment_strict_send`",
      "DEX offers (manage_offer bucket): `manage_buy_offer`, `manage_sell_offer`, `create_passive_sell_offer`",
      "Related (liquidity pools): `liquidity_pool_deposit`, `liquidity_pool_withdraw`",
      "Top route assets when Hubble exposes path details",
      "Exportable CSV rows for each subtype under its split bucket",
    ],
    exclusions: [
      "Realized trade notional for DEX offer and liquidity-pool operations",
      "Order book reconstruction or off-chain price impact",
      "Any cross-asset total or USD conversion",
      "The endpoint assets of a path are not counted as intermediate assets unless present in the route path",
      "Operation types outside the three documented buckets (for example plain `payment`)",
    ],
    limitations: [
      "XLM uses native path-payment amount fields; USDC is limited to the supported issuer and source/destination fields. Missing or drifted amount fields soft-fail independently of the activity response.",
      "Missing category subtypes soft-fail to count 0 with `available: false` and do not fail the activity response or omit their bucket.",
      "Route-hop assets are best-effort JSON extraction from Hubble row details; an absent route path yields no ranked assets and does not fail the activity response.",
      "Offer size is not executed trade volume. Pool operation counts do not identify a pool or its traded value.",
      "Hubble freshness and partial-period limits apply.",
    ],
  },
  {
    id: "claimable-velocity",
    title: "Claimable-balance create vs claim velocity",
    summary:
      "Dual UTC-day series of classic claimable-balance create and claim operations for the selected period, with a net outstanding delta of creates minus claims when the series is computable.",
    unit: "operations (count) per UTC day; net outstanding delta as a signed operation count",
    aggregation:
      "Rows typed `create_claimable_balance` and `claim_claimable_balance` are summed by UTC calendar day of `closed_at`. Net outstanding delta is period creates minus period claims.",
    timeBasis:
      "Same selected period bounds as operations. Bucket labels are UTC dates (YYYY-MM-DD).",
    source:
      "Typed claimable create/claim operation counts (fixture dataset locally; optional Hubble enrichment when available). Soft-fails when the series is missing or malformed.",
    inclusions: [
      "Creates: `create_claimable_balance`",
      "Claims: `claim_claimable_balance`",
    ],
    exclusions: [
      "Clawbacks (`clawback_claimable_balance`) and every non-claimable operation type",
      "Full claimable-balance ledger reconstruction and sponsor analytics",
      "Balances created before the selected period",
    ],
    limitations: [
      "Net outstanding delta is an operation-count approximation for the window; it is not on-chain claimable ledger state.",
      "Missing or malformed create/claim rows soft-fail the chart rather than inventing counts.",
      "Zero create and claim activity renders an empty state.",
      "Hubble freshness and partial-period limits apply.",
    ],
  },
  {
    id: "tvl",
    title: "TVL (total value locked)",
    summary:
      "Point-in-time estimate of value committed to protocols at a snapshot. Not currently shown as a dashboard KPI.",
    unit: "quoted currency at snapshot time (for example USD), after documented pricing",
    aggregation:
      "Sum of protocol balances at a timestamp; protocol adapters must state double-counting rules.",
    timeBasis: "Point-in-time snapshot, not a period sum.",
    source: "Protocol-specific reserve / pool state (planned; no default adapter yet).",
    inclusions: ["Balances explicitly held by supported protocol contracts"],
    exclusions: [
      "Wallet balances not locked in a protocol",
      "Unpriced or unverifiable reserves",
    ],
    limitations: [
      "TVL is sensitive to oracle price choice and can double-count assets bridged across protocols.",
      "Not exposed in the current dashboard UI.",
    ],
  },
  {
    id: "active-accounts",
    title: "Active accounts (source)",
    summary:
      "Distinct account public keys that sourced qualifying operations in the period.",
    unit: "accounts (distinct count)",
    aggregation: "COUNT(DISTINCT op_source_account) for closed operations in-range.",
    timeBasis: "Same selected period bounds as operations.",
    source:
      "`enriched_history_operations.op_source_account` filtered by `closed_at`.",
    inclusions: ["Accounts that appear as operation source accounts"],
    exclusions: [
      "Accounts that only receive payments without sourcing ops",
      "Contract IDs and muxed accounts (M...)",
    ],
    limitations: [
      "The treemap account list is top-N capped per operation type and is not the full active-account universe.",
      "Hubble lag can delay the newest hours.",
    ],
  },
  {
    id: "active-destination-accounts",
    title: "Active destination accounts",
    summary:
      "Distinct classic accounts that received qualifying payment, path-payment, account-creation, or merge operations in the period.",
    unit: "accounts (distinct count)",
    aggregation:
      "COUNT(DISTINCT destination_account) across payment-style operation types.",
    timeBasis: "Same selected period bounds as operations.",
    source:
      "`enriched_history_operations` destination fields (`to`, `account`, `into`) for selected types.",
    inclusions: [
      "G... accounts receiving payment, path payment, create_account, or account_merge",
    ],
    exclusions: [
      "Source-only wallets that never received qualifying ops",
      "Contract IDs, empty identifiers, and muxed accounts",
    ],
    limitations: [
      "Destination semantics differ from source active wallets; do not sum the two KPIs as a deduplicated user count.",
      "Only the documented operation types contribute to the destination count.",
    ],
  },
  {
    id: "active-contracts",
    title: "Active contracts",
    summary:
      "Soroban contracts with fee / invoke activity in the period, as returned by the contract activity query.",
    unit: "contracts (count)",
    aggregation:
      "Number of contract IDs returned by the period contract leaderboard query after grouping.",
    timeBasis: "Same selected period bounds as operations.",
    source:
      "`crypto-stellar.crypto_stellar_dbt.hourly_soroban_fee_agg_contract` grouped by `contract_id` with null/empty IDs removed.",
    inclusions: ["Contracts with non-empty contract_id and activity in-range"],
    exclusions: ["Null or empty contract IDs", "Non-contract classic accounts"],
    limitations: [
      "The current KPI uses the leaderboard result length, which is capped (top 200), so busy periods can undercount.",
      "Hubble lag can delay the newest hours.",
    ],
  },
  {
    id: "soroban-share",
    title: "Soroban share",
    summary:
      "Share of period operations whose type maps to the Soroban category.",
    unit: "percent of operations",
    aggregation:
      "(Soroban-category operation count / total operation count) × 100.",
    timeBasis: "Same selected period bounds as operations.",
    source:
      "Derived from operation type totals using LumenMap category mapping (`invoke_host_function`, footprint ops → Soroban).",
    inclusions: ["Operations mapped to the Soroban category"],
    exclusions: ["Classic payment, DEX, trustline, and account categories"],
    limitations: [
      "Category mapping is product-defined; raw Hubble types remain available in treemap drill-down.",
      "Undefined when total operations are zero.",
    ],
  },
  {
    id: "soroban-fees",
    title: "Soroban fees and resources",
    summary:
      "Period totals of Soroban fees charged, average non-refundable resource fee per invoke, and the contracts with the highest charged fees. Fixture mode shows a fixed sample of 1,250,000,000 stroops across 50,000 invokes (18,000 stroops per invoke).",
    unit: "stroops (integer fee units); average is stroops per invoke",
    aggregation:
      "SUM(total_fee_charged) for total fees. Average resources = SUM(total_non_refundable_resource_fee) / SUM(txn_count). Top contracts are the highest SUM(total_fee_charged) groups, capped at 8.",
    timeBasis:
      "Half-open hourly window on hour_agg: start <= hour_agg < end, using the same selected period bounds as the dashboard.",
    source:
      "`crypto-stellar.crypto_stellar_dbt.hourly_soroban_fee_agg_contract` columns `hour_agg`, `contract_id`, `txn_count`, `total_fee_charged`, and `total_non_refundable_resource_fee`. Implemented by `sorobanFeeSummaryQuery` and `sorobanFeeContractQuery`.",
    inclusions: [
      "Hourly rows whose hour_agg falls in the selected period",
      "Charged fees (total_fee_charged) in stroops",
      "Non-refundable resource fee as the resource numerator",
      "Contract ids that are non-null and non-empty on the leaderboard",
    ],
    exclusions: [
      "Raw CPU instruction, read-byte, and write-byte counters (not columns of this aggregate)",
      "Refund and rent breakdowns",
      "Per-ledger fee-market simulation",
      "Classic (non-Soroban) fees",
      "Rows with a null or empty contract id on the leaderboard",
    ],
    limitations: [
      "The public gold dictionary documents these fee columns, but the dbt dataset used by LumenMap may lag that dictionary. A missing column returns status unavailable with reason schema_drift and does not fail the activity API.",
      "txn_count is a transaction count on the hourly aggregate, not an operation count. The panel labels it as invokes.",
      "Average resources are stroops of non-refundable resource fee per transaction. That charge covers CPU, reads, writes, and bandwidth, but it is not an instruction or byte count.",
      "Contract totals are not network-wide: operations with no resolvable contract id are absent from this table, and the leaderboard is top 8 by fee.",
      "Fixture mode ignores the selected period for the numbers and always renders the documented sample: 1,250,000,000 fee stroops, 50,000 invokes, 18,000 stroops of resource fee per invoke.",
      "Hubble lag and partial periods apply. Null aggregate cells are treated as zero; an invoke count of zero leaves the average null.",
    ],
  },
  {
    id: "network-fee-pressure",
    title: "Network fee pressure",
    summary: "Hourly for Today and daily for longer periods, showing classic fee pressure and Soroban resource fees beside operation activity.",
    unit: "Classic p95 charged stroops per operation; Soroban average non-refundable resource stroops per contract transaction; operation count.",
    aggregation: "Classic: APPROX_QUANTILES(fee_charged / operation_count, 100)[95] on transactions with zero or null resource_fee. Soroban: SUM(total_non_refundable_resource_fee) / SUM(txn_count). Operation counts come from the dashboard time series.",
    timeBasis: "UTC buckets in the selected half-open period. Today uses hours; 7 days, 30 days, and month use days.",
    source: "Mainnet Hubble bronze history_transactions for classic fees and dbt hourly_soroban_fee_agg_contract for Soroban resources. The operation sparkline uses the activity response; live testnet fees are unavailable.",
    inclusions: ["Charged transaction fees in stroops", "Non-refundable Soroban resource fees attributed to contracts"],
    exclusions: ["Pending bids and fee-market simulation", "Soroban transactions with no contract aggregate row", "Refundable fees and rent detail"],
    limitations: ["Each fee series soft-fails independently when its table or columns are unavailable; the panel hides when neither series has data.", "The three sparklines use independent vertical scales; compare timing, not absolute height. Hubble lag and partial periods apply.", "Fixture values are synthetic: classic p95 starts at 100 stroops/op and adds 25 per bucket modulo 5; Soroban average starts at 18,000 stroops/transaction and adds 2,000 per bucket modulo 4. Bucket 14 adds 175 and 10,000 respectively."],
  },
  {
    id: "top-category",
    title: "Top category",
    summary:
      "The LumenMap activity category with the largest operation count in the period.",
    unit: "category label",
    aggregation: "Argmax of summed operation counts across category groups.",
    timeBasis: "Same selected period bounds as operations.",
    source: "Derived from operation type totals and `TYPE_TO_GROUP` mapping.",
    inclusions: [
      "Soroban, Payments, DEX, Liquidity Pools, Claimable Balances, Trustlines, Account Operations, Other",
    ],
    exclusions: ["Entity-level rankings (accounts/contracts)"],
    limitations: [
      "Ties resolve by sort order of aggregated totals; label is categorical, not a numeric volume.",
    ],
  },
  {
    id: "operation-categories",
    title: "Operation categories",
    summary:
      "Presentation grouping that maps each classic and Soroban operation type to exactly one activity category.",
    unit: "operations (count), grouped",
    aggregation:
      "Every operation-type total is assigned to one category through `TYPE_TO_GROUP`; category totals sum the assigned type counts and unmapped types fall into Other.",
    timeBasis: "Same selected period bounds as operations.",
    source:
      "`TYPE_TO_GROUP` and `GROUP_LABELS` in `lib/constants.ts`. The DeFi-on-classic tables rank the same `op_source_account` rows the treemap uses and are served as `classicDeFi` on `/api/v1/activity`.",
    inclusions: [
      "Liquidity Pools: `liquidity_pool_deposit`, `liquidity_pool_withdraw`",
      "Claimable Balances: `create_claimable_balance`, `claim_claimable_balance`, `clawback_claimable_balance`",
      "DEX: `manage_buy_offer`, `manage_sell_offer`, `create_passive_sell_offer`",
      "Account Operations: `set_options`, `bump_sequence`, `allow_trust`, `manage_data`, `begin_sponsoring_future_reserves`, `end_sponsoring_future_reserves`, `revoke_sponsorship`, `clawback`, `set_trust_line_flags`",
      "Payments: `payment`, `path_payment_strict_receive`, `path_payment_strict_send`, `create_account`, `account_merge`",
      "Soroban Contracts: `invoke_host_function`, `extend_footprint_ttl`, `restore_footprint`",
      "Trustlines: `change_trust`",
      "Other: `inflation` and any type the mapping does not know",
    ],
    exclusions: [
      "Pool or claimable-balance identity: a category counts operations, it does not identify a pool",
      "Cross-category double counting: an operation belongs to exactly one category",
    ],
    limitations: [
      "Moving a type between categories changes every historical category comparison unless the older version is named.",
      "Classic liquidity-pool and claimable-balance operations are counted separately from Soroban AMM contracts, which stay in Soroban Contracts.",
    ],
  },
  {
    id: "time-basis",
    title: "Time basis and partial periods",
    summary:
      "How LumenMap bounds Today, multi-day windows, and the calendar month.",
    unit: "n/a",
    aggregation: "n/a",
    timeBasis:
      "Period start/end come from the dashboard period control. The current day or month can be partial until the period ends.",
    source: "`lib/periods.ts` period resolver used by `/api/activity`.",
    inclusions: ["Closed operations with `closed_at` inside the resolved bounds"],
    exclusions: ["Activity outside the selected bounds"],
    limitations: [
      "Partial current periods are expected to grow as new Hubble batches arrive.",
      "Host timezone can affect local period boundaries until an explicit UTC policy is enforced.",
    ],
  },
  {
    id: "hubble-freshness",
    title: "Hubble freshness",
    summary:
      "Analytics numbers follow Hubble’s batch refresh, not sub-second chain tip state.",
    unit: "n/a",
    aggregation: "n/a",
    timeBasis: "Intraday Hubble batches; exact lag varies.",
    source: "Stellar Hubble BigQuery datasets.",
    inclusions: ["Data present in the Hubble tables at query time"],
    exclusions: ["Unindexed tip activity"],
    limitations: [
      "Recent intervals can under-report until the next Hubble refresh.",
      "API responses may be cached for several minutes server-side.",
    ],
  },
];

export function getMethodologySection(
  id: MethodologySectionId,
): MethodologySection {
  const section = METHODOLOGY_SECTIONS.find((entry) => entry.id === id);
  if (!section) {
    throw new Error(`Unknown methodology section: ${id}`);
  }
  return section;
}

export function methodologyPath(id: MethodologySectionId): string {
  return `/methodology#${id}`;
}

export interface MethodologyVersionChange {
  metricId: string;
  title: string;
  changeType: "added" | "updated" | "clarified";
  previousRule: string;
  currentRule: string;
  anchorHref: string;
}

export interface MethodologyVersionEntry {
  version: string;
  anchorId: string;
  releasedAt: string;
  summary: string;
  changes: MethodologyVersionChange[];
}

export function versionAnchorId(version: string): string {
  return `version-${version.replace(/[^a-zA-Z0-9]+/g, "-")}`;
}

export const METHODOLOGY_CHANGELOG: MethodologyVersionEntry[] = [
  {
    version: "2.2.0",
    anchorId: versionAnchorId("2.2.0"),
    releasedAt: "2026-10-01",
    summary:
      "Added classic vs Soroban liquidity-flow splits, destination account tracking, and network fee pressure methodology.",
    changes: [
      {
        metricId: "active-destination-accounts",
        title: "Active destination accounts",
        changeType: "added",
        previousRule:
          "Only source accounts (`active_accounts`) were surfaced in KPI definitions.",
        currentRule:
          "Tracks distinct classic (G...) destination accounts receiving payments, path payments, account creations, or merges independently of source wallets.",
        anchorHref: "/methodology#active-destination-accounts",
      },
      {
        metricId: "liquidity-flow",
        title: "Path payments and DEX liquidity flow",
        changeType: "updated",
        previousRule:
          "Classic offer operations and path payments were grouped strictly inside broad operation categories.",
        currentRule:
          "Splits manage_offer, path_payment, and related LP subtypes with independent asset-unit amount totals.",
        anchorHref: "/methodology#liquidity-flow",
      },
      {
        metricId: "network-fee-pressure",
        title: "Network fee pressure",
        changeType: "added",
        previousRule: "Only aggregate Soroban contract fee totals were exposed.",
        currentRule:
          "Tracks classic per-operation p95 charged fees alongside average non-refundable Soroban contract resource fees.",
        anchorHref: "/methodology#network-fee-pressure",
      },
    ],
  },
  {
    version: "2.1.0",
    anchorId: versionAnchorId("2.1.0"),
    releasedAt: "2026-08-15",
    summary:
      "Refined Soroban share denominator guardrails and claimable balance net delta accounting.",
    changes: [
      {
        metricId: "soroban-share",
        title: "Soroban share denominator",
        changeType: "clarified",
        previousRule:
          "Soroban share previously showed 0% implicitly when periods had zero closed operations.",
        currentRule:
          "Explicitly marks Soroban share undefined/zero-guarded when total closed operations equal zero, with coverage caveats.",
        anchorHref: "/methodology#soroban-share",
      },
      {
        metricId: "claimable-velocity",
        title: "Claimable balance velocity",
        changeType: "added",
        previousRule:
          "Claimable balance operations fell under general classic account counters.",
        currentRule:
          "Separates `create_claimable_balance` vs `claim_claimable_balance` counts and net outstanding delta without attributing ownership.",
        anchorHref: "/methodology#claimable-velocity",
      },
    ],
  },
  {
    version: "2.0.0",
    anchorId: versionAnchorId("2.0.0"),
    releasedAt: "2026-06-01",
    summary:
      "Baseline canonical definitions separating operation counts, transaction counts, asset-specific volume, and active entities.",
    changes: [
      {
        metricId: "operations",
        title: "Operations vs transactions separation",
        changeType: "updated",
        previousRule: "Activity tiles displayed ambiguous event counts across views.",
        currentRule:
          "Separates operation-level `COUNT(*)` (`operations`) from distinct transaction hashes (`transactions`) and single-category assignment.",
        anchorHref: "/methodology#operations",
      },
    ],
  },
];
