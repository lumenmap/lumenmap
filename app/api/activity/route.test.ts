import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { GET as legacyGET } from "./route";
import {
  GET as sharedGET,
  handleActivityRequest,
  handleRawActivityRequest,
  parseActivityPeriod,
  parseActivityWindow,
  toVisualizationResponse,
} from "./_handler";
import { GET as v1GET } from "../v1/activity/route";
import { GET as rawV1GET } from "../v1/activity/raw/route";
import type {
  ActivityDataset,
  ActivityRawResearchResponse,
  ActivityVisualizationResponse,
  Period,
} from "@/lib/types";
import { buildActivityMetricProvenance } from "@/lib/metrics/provenance";
import { getFixtureActivityData } from "@/lib/fixtures/activity";
import { BigQueryLimitExceededError } from "@/lib/hubble/errors";
import { previousPeriodAnchor, resolvePeriod } from "@/lib/periods";

const supportedPeriods: Period[] = ["1d", "7d", "30d", "month"];

function mockActivityDataset(period: Period): ActivityDataset {
  return {
    period,
    start: "2026-08-03T00:00:00.000Z",
    end: "2026-08-03T23:59:59.999Z",
    source: "hubble",
    sourceTimestamp: "2026-08-03T12:00:00.000Z",
    isPeriodComplete: false,
    categories: [],
    transactionCategories: [],
    contracts: [],
    accounts: [],
    sorobanFunctions: [],
    sorobanFunctionContracts: [],
    usdcPaymentVolume: {
      amount: 0,
      unit: "USDC",
      assetSetId: "stellar-mainnet-usdc-v1",
      methodology: "docs/metric-methodology.md#usdc-payment-volume",
      assets: [],
    },
    usdcCategories: [],
    usdcAccounts: [],
    kpis: {
      totalOps: { kind: "operations", unit: "ops", value: 0 },
      sorobanShare: { kind: "share", unit: "percent", value: 0 },
      topCategory: "none",
      activeContracts: { kind: "entity_count", unit: "count", value: 0 },
      activeWallets: { kind: "entity_count", unit: "count", value: 0 },
      activeDestinationAccounts: { kind: "entity_count", unit: "count", value: 0 },
    },
    treemaps: {
      events: {
        name: "Events",
        value: 0,
        metric: "operation_count",
        unit: { kind: "count", subject: "operation" },
      },
      actors: {
        name: "Actors",
        value: 0,
        metric: "operation_count",
        unit: { kind: "count", subject: "operation" },
      },
      txn_events: {
        name: "Transaction Events",
        value: 0,
        metric: "transaction_count",
        unit: { kind: "count", subject: "transaction" },
      },
      txn_actors: {
        name: "Transaction Actors",
        value: 0,
        metric: "transaction_count",
        unit: { kind: "count", subject: "transaction" },
      },
      xlm_events: {
        name: "XLM Events",
        metric: "asset_volume",
        value: "0",
        unit: {
          kind: "asset",
          asset: { type: "native", code: "XLM" },
        },
      },
      xlm_actors: {
        name: "XLM Actors",
        metric: "asset_volume",
        value: "0",
        unit: {
          kind: "asset",
          asset: { type: "native", code: "XLM" },
        },
      },
      usdc_events: {
        name: "USDC Events",
        metric: "asset_volume",
        value: "0",
        unit: {
          kind: "asset",
          asset: {
            type: "issued",
            code: "USDC",
            issuer: "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN",
          },
        },
      },
      usdc_actors: {
        name: "USDC Actors",
        metric: "asset_volume",
        value: "0",
        unit: {
          kind: "asset",
          asset: {
            type: "issued",
            code: "USDC",
            issuer: "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPPPRE34K4KZVN",
          },
        },
      },
      protocol_tvl: {
        name: "Protocol TVL",
        metric: "tvl",
        value: "0",
        unit: {
          kind: "asset",
          asset: { type: "issued", code: "USD", issuer: "adapter" },
        },
        children: [],
      },
    },
    metricProvenance: buildActivityMetricProvenance(),
  };
}

function representativeActivityDataset(): ActivityDataset {
  return {
    ...mockActivityDataset("1d"),
    categories: Array.from({ length: 40 }, (_, index) => ({
      type_string: `operation_type_${index}`,
      op_count: 10_000 - index,
      xlm_volume: 1_000 - index,
    })),
    contracts: Array.from({ length: 80 }, (_, index) => ({
      contract_id: `C${index.toString().padStart(55, "0")}`,
      op_count: 5_000 - index,
    })),
    accounts: Array.from({ length: 250 }, (_, index) => ({
      account_id: `G${index.toString().padStart(55, "0")}`,
      type_string: `operation_type_${index % 10}`,
      op_count: 2_000 - index,
      xlm_volume: 500 - index,
    })),
    sorobanFunctions: Array.from({ length: 80 }, (_, index) => ({
      function_name: `function_${index}`,
      op_count: 1_000 - index,
    })),
    sorobanFunctionContracts: Array.from({ length: 250 }, (_, index) => ({
      function_name: `function_${index % 20}`,
      contract_id: `C${index.toString().padStart(55, "0")}`,
      op_count: 750 - index,
    })),
  };
}

describe("parseActivityPeriod", () => {
  test("defaults to 1d only when the period parameter is absent", () => {
    assert.deepEqual(parseActivityPeriod(null), { ok: true, period: "1d" });
  });

  test("accepts documented periods", () => {
    for (const period of supportedPeriods) {
      assert.deepEqual(parseActivityPeriod(period), { ok: true, period });
    }
  });

  test("rejects empty and unsupported explicit periods", () => {
    for (const period of ["", "1y"]) {
      assert.deepEqual(parseActivityPeriod(period), {
        ok: false,
        status: 400,
        body: {
          code: "INVALID_PERIOD",
          message: "Unsupported activity period.",
          supported: supportedPeriods,
        },
      });
    }
  });
});

describe("parseActivityWindow", () => {
  test("defaults to the current window when the parameter is absent", () => {
    assert.deepEqual(parseActivityWindow(null), { ok: true, window: "current" });
  });

  test("accepts explicit current and prev windows", () => {
    assert.deepEqual(parseActivityWindow("current"), {
      ok: true,
      window: "current",
    });
    assert.deepEqual(parseActivityWindow("prev"), { ok: true, window: "prev" });
  });

  test("rejects unsupported windows", () => {
    for (const window of ["", "previous", "next"]) {
      assert.deepEqual(parseActivityWindow(window), {
        ok: false,
        status: 400,
        body: {
          code: "INVALID_WINDOW",
          message: "Unsupported activity window.",
          supported: ["current", "prev"],
        },
      });
    }
  });
});

describe("window=prev (treemap diff mode, issue #447)", () => {
  test("passes an anchor that resolves to the previous equal-length window", async () => {
    const anchors: (Date | undefined)[] = [];
    const response = await handleActivityRequest(
      new Request("http://localhost/api/v1/activity?period=7d&window=prev"),
      async (period, _correlationId, _network, options) => {
        anchors.push(options?.anchor);
        return mockActivityDataset(period);
      },
    );

    assert.equal(response.status, 200);
    assert.equal(anchors.length, 1);
    const anchor = anchors[0];
    assert.ok(anchor instanceof Date);

    const active = resolvePeriod("7d", new Date());
    const previous = resolvePeriod("7d", anchor);
    // Adjacent: the previous window ends right where the active one starts.
    assert.equal(active.start.getTime() - previous.end.getTime(), 1);
    assert.equal(
      previous.end.getTime() - previous.start.getTime(),
      active.end.getTime() - active.start.getTime(),
    );
  });

  test("does not pass an anchor for the default window", async () => {
    let sawAnchor = false;
    const response = await handleActivityRequest(
      new Request("http://localhost/api/v1/activity?period=7d"),
      async (period, _correlationId, _network, options) => {
        if (options?.anchor) sawAnchor = true;
        return mockActivityDataset(period);
      },
    );

    assert.equal(response.status, 200);
    assert.equal(sawAnchor, false);
  });

  test("returns 400 for unsupported windows without invoking the provider", async () => {
    let callCount = 0;
    const response = await handleActivityRequest(
      new Request("http://localhost/api/v1/activity?period=1d&window=next"),
      async (period) => {
        callCount += 1;
        return mockActivityDataset(period);
      },
    );

    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), {
      code: "INVALID_WINDOW",
      message: "Unsupported activity window.",
      supported: ["current", "prev"],
    });
    assert.equal(callCount, 0);
  });

  test("fixture mode serves the previous window's range for window=prev", async () => {
    const previousSource = process.env.LUMENMAP_DATA_SOURCE;
    process.env.LUMENMAP_DATA_SOURCE = "fixture";
    try {
      const response = await handleActivityRequest(
        new Request("http://localhost/api/v1/activity?period=1d&window=prev"),
      );

      assert.equal(response.status, 200);
      const body = (await response.json()) as ActivityVisualizationResponse;
      const expected = resolvePeriod("1d", previousPeriodAnchor("1d"));
      assert.equal(body.period, "1d");
      assert.equal(body.start, expected.start.toISOString());
      assert.equal(body.end, expected.end.toISOString());
      assert.ok(body.liquidityFlow);
      assert.equal(body.liquidityFlow.pathPaymentCount, 48_100);
    } finally {
      if (previousSource === undefined) {
        delete process.env.LUMENMAP_DATA_SOURCE;
      } else {
        process.env.LUMENMAP_DATA_SOURCE = previousSource;
      }
    }
  });
});

describe("GET /api/activity and /api/v1/activity", () => {
  test("v1 route wraps the shared handler for tracing", () => {
    assert.equal(legacyGET, sharedGET);
    assert.notEqual(v1GET, sharedGET);
  });

  test("returns 200 and defaults to 1d when period is missing", async () => {
    const calls: Period[] = [];
    const response = await handleActivityRequest(
      new Request("http://localhost/api/activity"),
      async (period) => {
        calls.push(period);
        return mockActivityDataset(period);
      },
    );

    assert.equal(response.status, 200);
    assert.deepEqual(calls, ["1d"]);
    const body = (await response.json()) as ActivityVisualizationResponse;
    assert.equal(body.period, "1d");
    assert.equal(
      body.metricProvenance[body.treemaps.events.metric].methodology.id,
      "operations",
    );
  });

  test("returns 200 for each supported period", async () => {
    const calls: Period[] = [];

    for (const period of supportedPeriods) {
      const response = await handleActivityRequest(
        new Request(`http://localhost/api/activity?period=${period}`),
        async (requestedPeriod) => {
          calls.push(requestedPeriod);
          return mockActivityDataset(requestedPeriod);
        },
      );

      assert.equal(response.status, 200);
      assert.equal((await response.json()).period, period);
    }

    assert.deepEqual(calls, supportedPeriods);
  });

  test("returns 400 for invalid explicit periods without invoking the provider", async () => {
    for (const period of ["", "1y"]) {
      let callCount = 0;
      const response = await handleActivityRequest(
        new Request(`http://localhost/api/activity?period=${period}`),
        async () => {
          callCount += 1;
          return mockActivityDataset("1d");
        },
      );

      assert.equal(response.status, 400);
      assert.deepEqual(await response.json(), {
        code: "INVALID_PERIOD",
        message: "Unsupported activity period.",
        supported: supportedPeriods,
      });
      assert.equal(callCount, 0);
    }
  });

  test("returns identical successful responses for legacy and v1 paths", async () => {
    const fetchActivityData = async (period: Period) =>
      mockActivityDataset(period);
    const injectedLegacy = await handleActivityRequest(
      new Request("http://localhost/api/activity?period=7d"),
      fetchActivityData,
    );
    const injectedV1 = await handleActivityRequest(
      new Request("http://localhost/api/v1/activity?period=7d"),
      fetchActivityData,
    );

    assert.equal(injectedLegacy.status, 200);
    assert.equal(injectedV1.status, 200);
    assert.deepEqual(await injectedLegacy.json(), await injectedV1.json());
  });

  test("omits raw research collections from the compact response", async () => {
    const response = await handleActivityRequest(
      new Request("http://localhost/api/v1/activity?period=1d"),
      async () => representativeActivityDataset(),
    );
    const body = (await response.json()) as Record<string, unknown>;

    for (const key of [
      "categories",
      "contracts",
      "accounts",
      "sorobanFunctions",
      "sorobanFunctionContracts",
      "rows",
    ]) {
      assert.equal(key in body, false, `${key} must not be in the compact response`);
    }
    assert.ok("kpis" in body);
    assert.ok("treemaps" in body);
    assert.ok("metricProvenance" in body);
  });

  test("carries classic DeFi account rankings in the compact response", async () => {
    const fixture = getFixtureActivityData("1d");
    const response = await handleActivityRequest(
      new Request("http://localhost/api/v1/activity?period=1d"),
      async () => fixture,
    );
    const body = (await response.json()) as ActivityVisualizationResponse;

    const liquidityPools = body.classicDeFi?.liquidityPools;
    const claimableBalances = body.classicDeFi?.claimableBalances;
    assert.ok(liquidityPools, "liquidity-pool breakdown is missing");
    assert.ok(claimableBalances, "claimable-balance breakdown is missing");

    assert.equal(liquidityPools.scope, "liquidity_pools");
    assert.ok(liquidityPools.totalOps > 0, "fixture LP ops should be ranked");
    assert.ok(claimableBalances.totalOps > 0, "fixture claimable ops should be ranked");
    assert.ok(liquidityPools.rows.length > 0);
    assert.ok(claimableBalances.rows.length > 0);

    const rows = [...liquidityPools.rows, ...claimableBalances.rows];
    for (const row of rows) {
      assert.ok(row.ops > 0);
      assert.ok(row.byType.length > 0, `${row.accountId} has no per-type counts`);
    }
    for (const breakdown of [liquidityPools, claimableBalances]) {
      const ops = breakdown.rows.map((row) => row.ops);
      assert.deepEqual(
        [...ops].sort((a, b) => b - a),
        ops,
        "rows must stay ranked by operations",
      );
    }

    // Rankings are derived from the same source-account rows the treemap uses.
    const lpTypes = new Set(
      fixture.accounts
        .filter((row) => row.type_string.startsWith("liquidity_pool_"))
        .map((row) => row.account_id),
    );
    for (const row of liquidityPools.rows) {
      assert.ok(lpTypes.has(row.accountId), `${row.accountId} is not an LP source account`);
    }
  });

  test("carries both fixture lifecycle operation counts in the compact response", () => {
    const body = toVisualizationResponse(getFixtureActivityData("1d"));
    assert.deepEqual(body.accountLifecycle, { created: 6_000, merged: 1_200 });
  });

  test("keeps the representative compact payload below 40% of the combined fixture", () => {
    const fixture = representativeActivityDataset();
    const combinedBytes = Buffer.byteLength(JSON.stringify(fixture));
    const compactBytes = Buffer.byteLength(
      JSON.stringify(toVisualizationResponse(fixture)),
    );

    assert.ok(
      compactBytes < combinedBytes * 0.4,
      `expected compact payload (${compactBytes} bytes) to be below 40% of combined fixture (${combinedBytes} bytes)`,
    );
  });

  test("returns a safe provider error response", async () => {
    const originalConsoleError = console.error;
    console.error = () => {};

    try {
      const response = await handleActivityRequest(
        new Request("http://localhost/api/v1/activity?period=30d"),
        async () => {
          throw new Error("BigQuery query failed with backend detail");
        },
      );

      assert.equal(response.status, 500);
      assert.deepEqual(await response.json(), {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred. Please try again later.",
      });
    } finally {
      console.error = originalConsoleError;
    }
  });

  test("does not expose a provider message in a limit error", async () => {
    const response = await handleActivityRequest(
      new Request("http://localhost/api/v1/activity"),
      async () => {
        throw new BigQueryLimitExceededError(
          "Unrecognized name: details at [12:5]",
          100,
          "SELECT private_sql",
          {},
        );
      },
    );
    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), {
      code: "LIMIT_EXCEEDED",
      message: "Query scan budget exceeded. Please narrow the time range or filters to reduce data usage.",
    });
  });

  test("returns a safe schema validation error response", async () => {
    const originalConsoleError = console.error;
    console.error = () => {};

    try {
      const invalidDataset = mockActivityDataset("1d");
      invalidDataset.sourceTimestamp = "not-a-timestamp";

      const response = await handleActivityRequest(
        new Request("http://localhost/api/v1/activity?period=1d"),
        async () => invalidDataset,
      );

      assert.equal(response.status, 500);
      assert.deepEqual(await response.json(), {
        error: "Activity response failed validation",
      });
    } finally {
      console.error = originalConsoleError;
    }
  });
});

describe("GET /api/v1/activity/raw", () => {
  test("exports the explicit raw research route", () => {
    assert.equal(typeof rawV1GET, "function");
  });

  test("returns raw rows without visualization payloads", async () => {
    const fixture = representativeActivityDataset();
    const response = await handleRawActivityRequest(
      new Request("http://localhost/api/v1/activity/raw?period=1d"),
      async () => fixture,
    );
    const body = (await response.json()) as ActivityRawResearchResponse &
      Record<string, unknown>;

    assert.equal(response.status, 200);
    assert.deepEqual(body.rows.categories, fixture.categories);
    assert.deepEqual(body.rows.contracts, fixture.contracts);
    assert.deepEqual(body.rows.accounts, fixture.accounts);
    assert.deepEqual(body.rows.sorobanFunctions, fixture.sorobanFunctions);
    assert.deepEqual(
      body.rows.sorobanFunctionContracts,
      fixture.sorobanFunctionContracts,
    );
    assert.equal("kpis" in body, false);
    assert.equal("treemaps" in body, false);
  });
});

describe("activity cache headers", () => {
  test("in-progress periods get a shorter shared TTL than complete periods", async () => {
    const inProgress = await handleActivityRequest(
      new Request("http://localhost/api/v1/activity?period=1d"),
      async (period) => ({
        ...mockActivityDataset(period),
        isPeriodComplete: false,
      }),
    );
    const complete = await handleActivityRequest(
      new Request("http://localhost/api/v1/activity?period=30d"),
      async (period) => ({
        ...mockActivityDataset(period),
        isPeriodComplete: true,
      }),
    );

    assert.equal(inProgress.status, 200);
    assert.equal(complete.status, 200);
    assert.equal(
      inProgress.headers.get("cache-control"),
      "public, max-age=60, s-maxage=60",
    );
    assert.equal(
      complete.headers.get("cache-control"),
      "public, max-age=900, s-maxage=900",
    );
  });

  test("mirrors the shared TTL onto the CDN cache headers", async () => {
    const response = await handleActivityRequest(
      new Request("http://localhost/api/v1/activity?period=7d"),
      async (period) => ({
        ...mockActivityDataset(period),
        isPeriodComplete: true,
      }),
    );

    const cacheControl = response.headers.get("cache-control");
    assert.equal(response.headers.get("cdn-cache-control"), cacheControl);
    assert.equal(
      response.headers.get("vercel-cdn-cache-control"),
      cacheControl,
    );
  });

  test("never caches error responses", async () => {
    const invalidPeriod = await handleActivityRequest(
      new Request("http://localhost/api/v1/activity?period=1y"),
      async (period) => mockActivityDataset(period),
    );

    assert.equal(invalidPeriod.status, 400);
    assert.equal(invalidPeriod.headers.get("cache-control"), "no-store");

    const invalidNetwork = await handleActivityRequest(
      new Request("http://localhost/api/v1/activity?period=1d&network=invalid"),
      async (period) => mockActivityDataset(period),
    );

    assert.equal(invalidNetwork.status, 400);
    assert.equal(invalidNetwork.headers.get("cache-control"), "no-store");

    const originalConsoleError = console.error;
    console.error = () => {};
    try {
      const failed = await handleActivityRequest(
        new Request("http://localhost/api/v1/activity?period=30d"),
        async () => {
          throw new Error("BigQuery query failed");
        },
      );

      assert.equal(failed.status, 500);
      assert.equal(failed.headers.get("cache-control"), "no-store");
    } finally {
      console.error = originalConsoleError;
    }
  });

  test("raw research endpoint applies shared cache headers and no-store on errors", async () => {
    const success = await handleRawActivityRequest(
      new Request("http://localhost/api/v1/activity/raw?period=1d"),
      async (period) => ({
        ...representativeActivityDataset(),
        period,
        isPeriodComplete: false,
      }),
    );
    assert.equal(success.status, 200);
    assert.equal(
      success.headers.get("cache-control"),
      "public, max-age=60, s-maxage=60",
    );
    assert.equal(
      success.headers.get("cdn-cache-control"),
      "public, max-age=60, s-maxage=60",
    );

    const invalid = await handleRawActivityRequest(
      new Request("http://localhost/api/v1/activity/raw?period=invalid"),
      async (period) => mockActivityDataset(period),
    );
    assert.equal(invalid.status, 400);
    assert.equal(invalid.headers.get("cache-control"), "no-store");
  });
});

describe("optional query degradation", () => {
  test("returns HTTP 200 with treemap data even when optional KPI queries fail", async () => {
    const response = await handleActivityRequest(
      new Request("http://localhost/api/v1/activity?period=1d"),
      async () => {
        // Simulate a dataset where optional queries (activeDestinationCount,
        // activeContractCount) would fail by returning mock data with 0 values.
        // In real failure scenarios, runOptionalQuery catches the error and
        // returns the fallback (0).
        const dataset = mockActivityDataset("1d");
        return {
          ...dataset,
          // Optional KPI queries have soft-failed; treemap still renders.
          kpis: {
            ...dataset.kpis,
            activeDestinationAccounts: { kind: "entity_count", unit: "count", value: 0 },
            activeContracts: { kind: "entity_count", unit: "count", value: 0 },
          },
        };
      },
    );

    assert.equal(response.status, 200);
    const body = (await response.json()) as ActivityVisualizationResponse;
    assert.equal(body.period, "1d");
    assert.ok("kpis" in body);
    assert.ok("treemaps" in body);
    // Even with soft-failed optional KPIs, the response is valid and cacheable.
    assert.equal(
      response.headers.get("cache-control"),
      "public, max-age=60, s-maxage=60",
    );
  });

  test("required query failures still return HTTP 500", async () => {
    const originalConsoleError = console.error;
    console.error = () => {};

    try {
      const response = await handleActivityRequest(
        new Request("http://localhost/api/v1/activity?period=1d"),
        async () => {
          // Simulate a required query failure (e.g., category query).
          throw new Error("BigQuery: SELECT * required queries failed");
        },
      );

      assert.equal(response.status, 500);
      assert.deepEqual(await response.json(), {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred. Please try again later.",
      });
    } finally {
      console.error = originalConsoleError;
    }
  });
});
