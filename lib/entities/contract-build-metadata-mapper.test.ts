import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  mapContractBuildMetadata,
  mapContractCodeRow,
  mapContractInstanceRow,
  mapHorizonContractRow,
  mapWasmHash,
} from "@/lib/entities/contract-build-metadata-mapper";

const SAMPLE_HASH =
  "4a64c8c8502df326f4ce06d98998dc7d8a61575a11d6c0fbd4c60d10dfe28ffa";

const INSTANCE_ROW = {
  contract_id: "CA4HEQTL2WPEUYKYKCDOHCDNIV4QHNJ7EL4J4NQ6VADP7SYHVRYZ7AW2",
  contract_key_type: "ScValTypeScvLedgerKeyContractInstance",
  deleted: false,
  last_modified_ledger: 51340700,
  closed_at: "2024-04-21T20:20:23Z",
  val_decoded: {
    contract_instance: {
      executable: { wasm: SAMPLE_HASH },
    },
  },
};

const CODE_ROW = {
  contract_code_hash: SAMPLE_HASH,
  deleted: false,
  last_modified_ledger: 51340657,
  closed_at: "2024-04-21T20:16:09Z",
  contract_code_ext_v: 1,
  n_functions: 12,
  n_exports: 4,
  n_instructions: 1800,
};

describe("mapWasmHash", () => {
  it("rejects null, blank, and truncated cells", () => {
    assert.equal(mapWasmHash(null), null);
    assert.equal(mapWasmHash(undefined), null);
    assert.equal(mapWasmHash(""), null);
    assert.equal(mapWasmHash("   "), null);
    assert.equal(mapWasmHash("abc"), null);
    assert.equal(mapWasmHash({ value: null }), null);
  });

  it("accepts 32-byte hex and BigQuery wrappers", () => {
    assert.equal(mapWasmHash(SAMPLE_HASH.toUpperCase()), SAMPLE_HASH);
    assert.equal(mapWasmHash({ value: SAMPLE_HASH }), SAMPLE_HASH);
  });
});

describe("mapContractBuildMetadata null rows", () => {
  it("drops a null instance row and returns unavailable metadata", () => {
    const mapped = mapContractBuildMetadata({
      instanceRows: [null],
      codeRows: [null],
      horizonRow: null,
    });
    assert.equal(mapped.wasmHash, null);
    assert.equal(mapped.executableKind, "unknown");
    assert.equal(mapped.functionCount, null);
    assert.equal(mapped.lastModifiedLedger, null);
  });

  it("skips null rows and keeps the first usable instance hash", () => {
    const mapped = mapContractBuildMetadata({
      instanceRows: [null, { wasm_hash: null }, INSTANCE_ROW],
      codeRows: [null, CODE_ROW],
    });
    assert.equal(mapped.wasmHash, SAMPLE_HASH);
    assert.equal(mapped.executableKind, "wasm");
    assert.equal(mapped.lastModifiedLedger, 51340700);
    assert.equal(mapped.functionCount, 12);
    assert.equal(mapped.exportCount, 4);
    assert.equal(mapped.instructionCount, 1800);
    assert.equal(mapped.codeExtVersion, 1);
  });

  it("treats a missing row list as unavailable", () => {
    const mapped = mapContractBuildMetadata({
      instanceRows: undefined,
      codeRows: undefined,
    });
    assert.equal(mapped.wasmHash, null);
    assert.equal(mapped.source, "hubble");
  });

  it("maps a Horizon payload with a null wasm_hash as unavailable", () => {
    assert.equal(mapHorizonContractRow(null), null);
    const mapped = mapContractBuildMetadata({
      horizonRow: { wasm_hash: null, last_modified_ledger: null },
      source: "horizon",
    });
    assert.equal(mapped.wasmHash, null);
    assert.equal(mapped.source, "horizon");
  });

  it("maps a Horizon payload that provides wasm_hash", () => {
    const mapped = mapContractBuildMetadata({
      horizonRow: {
        wasm_hash: SAMPLE_HASH,
        last_modified_ledger: 42,
        last_modified_time: "2025-01-02T00:00:00Z",
      },
    });
    assert.equal(mapped.wasmHash, SAMPLE_HASH);
    assert.equal(mapped.lastModifiedLedger, 42);
    assert.equal(mapped.source, "horizon");
  });
});

describe("instance and code row guards", () => {
  it("drops deleted instance rows and non-instance keys", () => {
    assert.equal(mapContractInstanceRow(null), null);
    assert.equal(
      mapContractInstanceRow({ ...INSTANCE_ROW, deleted: true }),
      null,
    );
    assert.equal(
      mapContractInstanceRow({
        ...INSTANCE_ROW,
        contract_key_type: "ScValTypeScvVec",
      }),
      null,
    );
  });

  it("reads stellar asset executables without inventing a WASM hash", () => {
    const mapped = mapContractInstanceRow({
      contract_key_type: "ScValTypeScvLedgerKeyContractInstance",
      deleted: false,
      last_modified_ledger: 10,
      val_decoded: JSON.stringify({
        contract_instance: { executable: { stellar_asset: true } },
      }),
    });
    assert.equal(mapped?.wasmHash, null);
    assert.equal(mapped?.executableKind, "stellar_asset");
  });

  it("drops null and blank code rows", () => {
    assert.equal(mapContractCodeRow(null), null);
    assert.equal(mapContractCodeRow({ contract_code_hash: null }), null);
    assert.equal(mapContractCodeRow({ contract_code_hash: "   " }), null);
    assert.equal(mapContractCodeRow({ ...CODE_ROW, deleted: true }), null);
  });
});
