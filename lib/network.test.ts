import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  getNetworkBannerMeta,
  isMetricSupportedOnNetwork,
  parseNetworkDeepLink,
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

  it("validates deep-link network parameters and blocks invalid or mixed links", () => {
    const plain = parseNetworkDeepLink("?period=7d");
    assert.equal(plain.network, "mainnet");
    assert.equal(plain.fellBack, false);
    assert.equal(plain.warning, null);

    const testnet = parseNetworkDeepLink("?network=TESTNET");
    assert.equal(testnet.network, "testnet");
    assert.equal(testnet.fellBack, false);

    const mixed = parseNetworkDeepLink("?network=mainnet&network=testnet");
    assert.equal(mixed.network, "mainnet");
    assert.equal(mixed.fellBack, true);
    assert.equal(mixed.reason, "mixed");
    assert.ok(mixed.warning?.includes("Mixed network"));

    const commaMixed = parseNetworkDeepLink("?network=mainnet,testnet");
    assert.equal(commaMixed.network, "mainnet");
    assert.equal(commaMixed.reason, "mixed");

    const invalid = parseNetworkDeepLink("?network=futurenet");
    assert.equal(invalid.network, "mainnet");
    assert.equal(invalid.fellBack, true);
    assert.equal(invalid.reason, "invalid");
    assert.ok(invalid.warning?.includes("futurenet"));
  });

  it("returns fixture testnet pack metadata for testnet banners", () => {
    assert.equal(getNetworkBannerMeta("mainnet", "fixture").visible, false);
    const meta = getNetworkBannerMeta("testnet", "fixture");
    assert.equal(meta.visible, true);
    assert.equal(meta.badge, "TESTNET");
    assert.equal(meta.packLabel, "Fixture testnet pack");
  });
});
