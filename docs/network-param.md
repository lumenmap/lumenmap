# `network` URL Query Parameter

LumenMap supports a `network` query parameter on dashboard URLs and `/api/v1/activity` requests to isolate Stellar network views safely.

## Supported Values

- `mainnet` (default): Standard production view backed by `LUMENMAP_MAINNET_BIGQUERY_DATASET` (or `crypto-stellar.crypto_stellar_dbt`). Omitted from canonical shared URLs unless needed.
- `testnet`: Enables testnet charts and surfaces the persistent non-color-only **TESTNET** banner (`NetworkBanner`) with a direct **Switch to Mainnet** control.

## Deep-Link Guards

- **Single-network isolation:** Links containing multiple or comma-separated `network` values (such as `?network=mainnet&network=testnet` or `?network=mainnet,testnet`) are refused so charts never silently mix datasets across networks. The dashboard falls back to `mainnet` and displays a dismissible warning notice.
- **Invalid value fallback:** Unknown network names fall back to `mainnet` with an explicit warning notice rather than loading ambiguous data.
- **Fixture mode:** When `LUMENMAP_USE_FIXTURES=1` and `network=testnet`, the banner labels the active view as **Fixture testnet pack**.
