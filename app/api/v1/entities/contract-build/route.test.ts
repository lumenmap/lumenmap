import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { FIXTURE_CONTRACTS } from "@/lib/fixtures/raw-data";
import { FIXTURE_CONTRACT_BUILD } from "@/lib/entities/contract-build-metadata-data";
import { GET } from "./route";

afterEach(() => {
  delete process.env.LUMENMAP_DATA_SOURCE;
});

test("route validates contract inputs before querying", async () => {
  const invalid = await GET(
    new Request("http://localhost/api/v1/entities/contract-build?id=bad"),
  );
  assert.equal(invalid.status, 400);
  const account = await GET(
    new Request(
      "http://localhost/api/v1/entities/contract-build?id=GA5XIGA5C7QTPTWXQHY6MCJRMTRZDOSHR6EFIBNDQTCQHG262N4GGKTM",
    ),
  );
  assert.equal(account.status, 400);
});

test("route serves the fixture contract sample hash", async () => {
  process.env.LUMENMAP_DATA_SOURCE = "fixture";
  const response = await GET(
    new Request(
      `http://localhost/api/v1/entities/contract-build?id=${FIXTURE_CONTRACTS.soroswap}`,
    ),
  );
  assert.equal(response.status, 200);
  assert.deepEqual(
    await response.json(),
    FIXTURE_CONTRACT_BUILD[FIXTURE_CONTRACTS.soroswap],
  );
});

test("route soft-fails unknown fixture contracts as unavailable", async () => {
  process.env.LUMENMAP_DATA_SOURCE = "fixture";
  const response = await GET(
    new Request(
      `http://localhost/api/v1/entities/contract-build?id=${FIXTURE_CONTRACTS.unknown}`,
    ),
  );
  assert.equal(response.status, 200);
  const body = (await response.json()) as { wasmHash: string | null };
  assert.equal(body.wasmHash, null);
});
