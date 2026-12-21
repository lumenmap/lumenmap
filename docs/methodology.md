# LumenMap metric methodology (v2.2.0)

Canonical counting rules for LumenMap metrics. These definitions describe how the product measures activity. They are **not** marketing claims about network health or protocol performance.

The interactive copy lives at [`/methodology`](/methodology). Section anchors:

| Section | Anchor |
| --- | --- |
| Operations | `#operations` |
| Operation categories | `#operation-categories` |
| Transactions | `#transactions` |
| Payment volume | `#payment-volume` |
| Path payments and DEX liquidity flow | `#liquidity-flow` |
| Claimable create vs claim velocity | `#claimable-velocity` |
| Claimable velocity · classification | `#claimable-velocity-classification` |
| Claimable velocity · net outstanding delta | `#claimable-velocity-net-delta` |
| Claimable velocity · limits | `#claimable-velocity-limits` |
| TVL | `#tvl` |
| Active accounts | `#active-accounts` |
| Active destination accounts | `#active-destination-accounts` |
| Active contracts | `#active-contracts` |
| Soroban share | `#soroban-share` |
| Soroban fees and resources | `#soroban-fees` |
| Top category | `#top-category` |
| Time basis | `#time-basis` |
| Hubble freshness | `#hubble-freshness` |
| Payment-flow graph | `#flow` |
| Flow · nodes | `#flow-nodes` |
| Flow · edges | `#flow-edges` |
| Flow · sampling and coverage | `#flow-sampling` |
| Flow · asset modes | `#flow-asset-modes` |
| Keyboard shortcuts | `#keyboard-shortcuts` |

Source of truth for metric section bodies: [`lib/metrics/methodology.ts`](../lib/metrics/methodology.ts).

Dashboard keyboard shortcuts (period, search focus, CSV export, Escape drill-down, and the `?` cheat sheet) are listed on the interactive methodology page at `#keyboard-shortcuts`. They are defined in [`lib/shortcuts.ts`](../lib/shortcuts.ts) and documented in [CONTRIBUTING](../CONTRIBUTING.md#keyboard-shortcuts).

Payment-flow graph anchors are exported from [`lib/metrics/flow-methodology-anchors.ts`](../lib/metrics/flow-methodology-anchors.ts) so the Flow legend and coverage badge link to stable ids. The canonical edge rules are in [`metric-methodology.md`](./metric-methodology.md#payment-flow-graph).
