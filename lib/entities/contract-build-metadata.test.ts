import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { clearCache } from "@/lib/hubble/cache";
import { FIXTURE_CONTRACTS } from "@/lib/fixtures/raw-data";
import {
  formatBuildCount,
  formatExecutableKind,
  formatLastModifiedAt,
  formatLastModifiedLedger,
  formatWasmHash,
} from "./contract-build-metadata";
import {
  FIXTURE_CONTRACT_BUILD,
  contractBuildBytesBilledLimit,
  contractCodeQuery,
  contractInstanceQuery,
  horizonContractUrl,
  loadContractBuildMetadata,
  resolveHubbleBronzeDataset,
} from "./contract-build-metadata-data";

afterEach(() => {
  clearCache();
  delete process.env.LUMENMAP_DATA_SOURCE;
  delete process.env.BIGQUERY_MAX_BYTES_BILLED;
  delete process.env.LUMENMAP_HUBBLE_BRONZE_DATASET;
  delete process.env.LUMENMAP_HORIZON_URL;
});

test("formats hash and build fields without inventing missing metadata", () => {
  const hash = FIXTURE_CONTRACT_BUILD[FIXTURE_CONTRACTS.soroswap].wasmHash;
  assert.equal(formatWasmHash(hash), hash);
  assert.equal(formatWasmHash(null), "Unavailable");
  assert.equal(formatWasmHash("bad"), "Unavailable");
  assert.equal(formatBuildCount(12), "12");
  assert.equal(formatBuildCount(null), "Unavailable");
  assert.equal(formatLastModifiedLedger(51340700), "51340700");
  assert.equal(formatLastModifiedLedger(null), "Unavailable");
  assert.equal(formatLastModifiedAt("2024-04-21T20:20:23.000Z"), "Apr 21, 2024");
  assert.equal(formatLastModifiedAt(null), "Unavailable");
  assert.equal(formatExecutableKind("wasm"), "WASM");
  assert.equal(formatExecutableKind("stellar_asset"), "Stellar Asset Contract");
  assert.equal(formatExecutableKind("unknown"), "Unavailable");
});

test("queries optional Hubble bronze contract tables and rejects bad datasets", () => {
  const instance = contractInstanceQuery("crypto-stellar.crypto_stellar");
  const code = contractCodeQuery("crypto-stellar.crypto_stellar");
  assert.match(instance, /soroban_contract_data/);
  assert.match(instance, /contract_id = @id/);
  assert.match(instance, /ScValTypeScvLedgerKeyContractInstance/);
  assert.match(code, /soroban_contract_code/);
  assert.match(code, /contract_code_hash = @hash/);
  assert.throws(() => contractInstanceQuery("bad`dataset"));
  assert.equal(resolveHubbleBronzeDataset("mainnet"), "crypto-stellar.crypto_stellar");
  assert.equal(resolveHubbleBronzeDataset("testnet"), "");
  assert.equal(
    horizonContractUrl("CA4HEQTL2WPEUYKYKCDOHCDNIV4QHNJ7EL4J4NQ6VADP7SYHVRYZ7AW2", "mainnet"),
    "https://horizon.stellar.org/contracts/CA4HEQTL2WPEUYKYKCDOHCDNIV4QHNJ7EL4J4NQ6VADP7SYHVRYZ7AW2",
  );
});

test("optional lookup never exceeds the configured or one-gigabyte query cap", () => {
  process.env.BIGQUERY_MAX_BYTES_BILLED = "5000000";
  assert.equal(contractBuildBytesBilledLimit(), 5_000_000);
  process.env.BIGQUERY_MAX_BYTES_BILLED = "5000000000";
  assert.equal(contractBuildBytesBilledLimit(), 1_073_741_824);
});

test("fixtures expose a sample hash and unknown contracts stay unavailable", async () => {
  process.env.LUMENMAP_DATA_SOURCE = "fixture";
  const known = await loadContractBuildMetadata(
    FIXTURE_CONTRACTS.soroswap,
    "mainnet",
  );
  assert.equal(
    known.wasmHash,
    FIXTURE_CONTRACT_BUILD[FIXTURE_CONTRACTS.soroswap].wasmHash,
  );
  assert.equal(known.source, "fixture");
  assert.equal(known.functionCount, 12);
  const missing = await loadContractBuildMetadata(
    FIXTURE_CONTRACTS.unknown,
    "mainnet",
  );
  assert.equal(missing.wasmHash, null);
  assert.equal(missing.source, "fixture");
});

test("live lookup soft-fails Hubble and Horizon errors", async () => {
  const id = "C" + "B".repeat(55);
  const hash = "4a64c8c8502df326f4ce06d98998dc7d8a61575a11d6c0fbd4c60d10dfe28ffa";
  let hubbleCalls = 0;
  const good = await loadContractBuildMetadata(
    id,
    "mainnet",
    async (sql, params) => {
      hubbleCalls += 1;
      if (sql.includes("soroban_contract_data")) {
        assert.equal(params.id, id);
        return [
          null,
          {
            contract_key_type: "ScValTypeScvLedgerKeyContractInstance",
            deleted: false,
            last_modified_ledger: 9,
            closed_at: "2024-01-02T00:00:00Z",
            val_decoded: { contract_instance: { executable: { wasm: hash } } },
          },
        ];
      }
      assert.equal(params.hash, hash);
      return [
        {
          contract_code_hash: hash,
          n_functions: 3,
          n_exports: 1,
          n_instructions: 40,
          contract_code_ext_v: 1,
        },
      ];
    },
    async () => {
      throw new Error("horizon should not run when Hubble has a hash");
    },
  );
  assert.equal(good.wasmHash, hash);
  assert.equal(good.functionCount, 3);
  assert.equal(good.source, "hubble");
  await loadContractBuildMetadata(id, "mainnet", async () => {
    hubbleCalls += 1;
    return [];
  });
  assert.equal(hubbleCalls, 2);

  const missingId = "C" + "C".repeat(55);
  const missing = await loadContractBuildMetadata(
    missingId,
    "mainnet",
    async () => {
      throw new Error("schema drift");
    },
    async () => {
      throw new Error("horizon missing");
    },
  );
  assert.equal(missing.wasmHash, null);
  assert.equal(missing.source, "hubble");
});

test("Horizon fills the hash when Hubble is unavailable", async () => {
  const id = "C" + "D".repeat(55);
  const hash = "8d151d7c213d1d72437a4bc17173d93b4fee7150bd7ff111e6e55cf698f9e4f9";
  const mapped = await loadContractBuildMetadata(
    id,
    "mainnet",
    async () => {
      throw new Error("no bronze table");
    },
    async (url) => {
      assert.match(url, /\/contracts\//);
      return { wasm_hash: hash, last_modified_ledger: 77 };
    },
  );
  assert.equal(mapped.wasmHash, hash);
  assert.equal(mapped.lastModifiedLedger, 77);
  assert.equal(mapped.source, "horizon");
});
