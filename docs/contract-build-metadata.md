# Contract WASM hash and build metadata

`DetailPanel` shows an optional **WASM hash and build metadata** section when a
Soroban contract is selected. The section is a definition list of the current
executable identity and a few WASM cost-input counts. It is a research cue for
upgrades, not a reproducible-build verifier and not a source browser.

## Sources

The on-demand lookup is `GET /api/v1/entities/contract-build?id=C…&network=mainnet|testnet`.
It is independent of the activity query registry.

1. **Fixture mode** returns a fixed sample hash for the named fixture contracts
   in `lib/fixtures/raw-data.ts`. Unknown fixture ids stay unavailable.
2. **Hubble**, when the optional bronze tables exist:
   - `crypto-stellar.crypto_stellar.soroban_contract_data` — latest non-deleted
     instance row (`contract_key_type = ScValTypeScvLedgerKeyContractInstance`).
     The WASM hash is read from `val_decoded.contract_instance.executable.wasm`.
   - `crypto-stellar.crypto_stellar.soroban_contract_code` — latest non-deleted
     code row for that hash. Build fields are `contract_code_ext_v`,
     `n_functions`, `n_exports`, and `n_instructions`.
3. **Horizon**, only when Hubble did not yield a hash. The loader requests
   `/contracts/{id}` and maps `wasm_hash` when that resource exists. Public
   Horizon currently omits a contracts collection, so this path soft-fails.

Null Hubble rows, blank hashes, schema drift, missing tables, bytes-billed
caps, and Horizon errors all leave the panel in an **Unavailable** state. The
rest of the dashboard is unaffected.

## Trust limits

- A matching hash means the ledger currently points at that WASM blob. It does
  **not** prove who compiled the blob, that the source is public, or that the
  build is reproducible.
- Native Stellar Asset Contracts have no uploaded WASM. The panel labels the
  executable as a Stellar Asset Contract and leaves the hash unavailable.
- Hubble ingestion can lag. `last_modified_ledger` and `closed_at` are the
  latest observed instance or code change, not a guarantee of tip state.
- Cost-input counts (`n_functions`, `n_exports`, `n_instructions`) describe the
  uploaded module as Hubble recorded it. Zero can be a real recorded value;
  a missing code row is shown as Unavailable, not zero.
- Copying the hash or opening Stellar Expert does not verify the contract.
  Expert is an independent explorer view of the same contract id.

Override the bronze dataset with `LUMENMAP_HUBBLE_BRONZE_DATASET` or
`LUMENMAP_TESTNET_HUBBLE_BRONZE_DATASET`. Override Horizon with
`LUMENMAP_HORIZON_URL`. The lookup is capped at the lower of
`BIGQUERY_MAX_BYTES_BILLED` and 1 GB.
