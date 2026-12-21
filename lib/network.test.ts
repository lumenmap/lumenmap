import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  collectActivityProvenanceNetworks,
  FIXTURE_TESTNET_PACK_LABEL,
  INVALID_NETWORK_NOTICE,
  isMetricSupportedOnNetwork,
  isNonMainnetNetwork,
  MIXED_NETWORK_NOTICE,
  parseNetworkSearchParam,
  provenanceNetworksAgree,
  resolveDashboardNetwork,
  resolveHubbleDataset,
  toProvenanceNetwork,
} from "./network";

describe("dashboard network", () => {
  const previous = {
    network: process.env.LUMENMAP_NETWORK,
    dataset: process.env.LUMENMAP_BIGQUERY_DATASET,
    mainnet: process.env.LUMENMAP_MAINNET_BIGQUERY_DATASET,
    testnet: process.env.LUMENMAP_TESTNET_BIGQUERY_DATASET,
  };

  beforeEach(() => {
    delete process.env.LUMENMAP_NETWORK;
    delete process.env.LUMENMAP_BIGQUERY_DATASET;
    delete process.env.LUMENMAP_MAINNET_BIGQUERY_DATASET;
    delete process.env.LUMENMAP_TESTNET_BIGQUERY_DATASET;
  });

  afterEach(() => {
    const restore = (
      key: keyof typeof previous,
      envKey: string,
    ) => {
      if (previous[key] === undefined) delete process.env[envKey];
      else process.env[envKey] = previous[key];
    };
    restore("network", "LUMENMAP_NETWORK");
    restore("dataset", "LUMENMAP_BIGQUERY_DATASET");
    restore("mainnet", "LUMENMAP_MAINNET_BIGQUERY_DATASET");
    restore("testnet", "LUMENMAP_TESTNET_BIGQUERY_DATASET");
  });

  it("defaults to mainnet", () => {
    assert.equal(resolveDashboardNetwork(), "mainnet");
    assert.equal(toProvenanceNetwork("mainnet"), "stellar_mainnet");
  });

  it("accepts explicit and env testnet selection", () => {
    assert.equal(resolveDashboardNetwork("testnet"), "testnet");
    process.env.LUMENMAP_NETWORK = "testnet";
    assert.equal(resolveDashboardNetwork(), "testnet");
    assert.equal(toProvenanceNetwork("testnet"), "stellar_testnet");
  });

  it("resolves dataset overrides without leaking defaults for bare testnet", () => {
    assert.equal(
      resolveHubbleDataset("mainnet"),
      "crypto-stellar.crypto_stellar_dbt",
    );
    assert.equal(resolveHubbleDataset("testnet"), "");
    process.env.LUMENMAP_TESTNET_BIGQUERY_DATASET = "my-proj.testnet_dbt";
    assert.equal(resolveHubbleDataset("testnet"), "my-proj.testnet_dbt");
  });

  it("blocks unsupported metrics on testnet", () => {
    assert.equal(isMetricSupportedOnNetwork("ops", "testnet"), true);
    assert.equal(isMetricSupportedOnNetwork("usdc", "testnet"), false);
    assert.equal(isMetricSupportedOnNetwork("usdc", "mainnet"), true);
  });
});

describe("network URL param parsing", () => {
  it("defaults to mainnet when the param is absent", () => {
    const parsed = parseNetworkSearchParam("?period=7d");
    assert.equal(parsed.network, "mainnet");
    assert.equal(parsed.specified, false);
    assert.equal(parsed.issue, null);
    assert.equal(parsed.notice, null);
  });

  it("accepts mainnet and testnet", () => {
    assert.equal(parseNetworkSearchParam("?network=mainnet").network, "mainnet");
    assert.equal(parseNetworkSearchParam("network=testnet").network, "testnet");
    assert.equal(parseNetworkSearchParam("?network=testnet").specified, true);
    assert.equal(isNonMainnetNetwork("testnet"), true);
    assert.equal(isNonMainnetNetwork("mainnet"), false);
  });

  it("falls back to mainnet for invalid values", () => {
    const parsed = parseNetworkSearchParam("?network=futurenet");
    assert.equal(parsed.network, "mainnet");
    assert.equal(parsed.issue, "invalid");
    assert.equal(parsed.notice, INVALID_NETWORK_NOTICE);

    const cased = parseNetworkSearchParam("?network=TESTNET");
    assert.equal(cased.network, "mainnet");
    assert.equal(cased.issue, "invalid");

    const empty = parseNetworkSearchParam("?network=");
    assert.equal(empty.network, "mainnet");
    assert.equal(empty.issue, "invalid");
  });

  it("refuses mixed network params in one view", () => {
    const parsed = parseNetworkSearchParam(
      "?network=mainnet&network=testnet",
    );
    assert.equal(parsed.network, "mainnet");
    assert.equal(parsed.issue, "mixed");
    assert.equal(parsed.notice, MIXED_NETWORK_NOTICE);
  });

  it("allows repeated identical network params", () => {
    const parsed = parseNetworkSearchParam(
      "?network=testnet&network=testnet",
    );
    assert.equal(parsed.network, "testnet");
    assert.equal(parsed.issue, null);
  });

  it("exposes the fixture testnet pack label", () => {
    assert.equal(FIXTURE_TESTNET_PACK_LABEL, "Fixture testnet pack");
  });

  it("detects mixed provenance networks", () => {
    assert.equal(
      provenanceNetworksAgree("testnet", [
        "stellar_testnet",
        "stellar_testnet",
      ]),
      true,
    );
    assert.equal(
      provenanceNetworksAgree("mainnet", ["stellar_testnet"]),
      false,
    );
    assert.equal(
      provenanceNetworksAgree("mainnet", [
        "stellar_mainnet",
        "stellar_testnet",
      ]),
      false,
    );
    assert.deepEqual(
      collectActivityProvenanceNetworks({
        metricProvenance: {
          operation_count: { coverage: { network: "stellar_mainnet" } },
          transaction_count: { coverage: { network: "stellar_testnet" } },
        },
      }),
      ["stellar_mainnet", "stellar_testnet"],
    );
  });
});
