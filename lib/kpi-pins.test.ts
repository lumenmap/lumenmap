import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_KPI_ORDER,
  KPI_PINS_STORAGE_KEY,
  loadKpiPins,
  moveKpiPin,
  parseKpiPins,
  saveKpiPins,
  serializeKpiPins,
  serializeKpiPinsParam,
  toggleKpiPin,
} from "./kpi-pins";

describe("kpi-pins persistence helpers", () => {
  it("restores defaults when input is empty, null, or invalid JSON", () => {
    assert.deepEqual(parseKpiPins(null), [...DEFAULT_KPI_ORDER]);
    assert.deepEqual(parseKpiPins(""), [...DEFAULT_KPI_ORDER]);
    assert.deepEqual(parseKpiPins("[]"), [...DEFAULT_KPI_ORDER]);
    assert.deepEqual(parseKpiPins("{not-json"), [...DEFAULT_KPI_ORDER]);
  });

  it("ignores unknown keys and duplicates while preserving order", () => {
    assert.deepEqual(
      parseKpiPins('["sorobanShare","bogusKey","totalOps","sorobanShare"]'),
      ["sorobanShare", "totalOps"],
    );
    assert.deepEqual(parseKpiPins("activeContracts,unknown,activeWallets"), [
      "activeContracts",
      "activeWallets",
    ]);
  });

  it("serializes for storage and URL query parameters", () => {
    assert.equal(
      serializeKpiPins(["activeContracts", "totalOps"]),
      '["activeContracts","totalOps"]',
    );
    assert.equal(
      serializeKpiPinsParam(["activeContracts", "totalOps"]),
      "activeContracts,totalOps",
    );
  });

  it("falls back to default strip when unpinning the last card", () => {
    assert.deepEqual(toggleKpiPin(["totalOps"], "totalOps"), [
      ...DEFAULT_KPI_ORDER,
    ]);
    assert.deepEqual(toggleKpiPin(["totalOps"], "sorobanShare"), [
      "totalOps",
      "sorobanShare",
    ]);
  });

  it("reorders pinned KPIs safely within bounds", () => {
    assert.deepEqual(
      moveKpiPin(["totalOps", "sorobanShare", "topCategory"], "sorobanShare", -1),
      ["sorobanShare", "totalOps", "topCategory"],
    );
    assert.deepEqual(moveKpiPin(["totalOps", "sorobanShare"], "totalOps", -1), [
      "totalOps",
      "sorobanShare",
    ]);
  });

  it("prefers URL parameter over localStorage and restores defaults when cleared", () => {
    const map = new Map<string, string>();
    const storage = {
      getItem: (key: string) => map.get(key) ?? null,
      setItem: (key: string, value: string) => {
        map.set(key, value);
      },
    };

    saveKpiPins(["activeContracts", "totalOps"], storage);
    assert.equal(
      map.get(KPI_PINS_STORAGE_KEY),
      '["activeContracts","totalOps"]',
    );
    assert.deepEqual(loadKpiPins({ storage }), ["activeContracts", "totalOps"]);
    assert.deepEqual(
      loadKpiPins({ search: "?kpis=sorobanShare,activeWallets", storage }),
      ["sorobanShare", "activeWallets"],
    );

    map.clear();
    assert.deepEqual(loadKpiPins({ storage }), [...DEFAULT_KPI_ORDER]);
  });
});
