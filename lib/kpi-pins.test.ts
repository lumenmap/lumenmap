import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_KPI_PINS,
  KPI_PINS_STORAGE_KEY,
  fallbackKpiPins,
  isDefaultKpiPins,
  moveKpiPin,
  parseKpiPins,
  readKpiPinsFromSearch,
  readKpiPinsFromStorage,
  resolveKpiPins,
  serializeKpiPins,
  serializeKpiPinsParam,
  toggleKpiPin,
  visibleKpiPins,
  writeKpiPinsToSearch,
  writeKpiPinsToStorage,
  type KpiPinId,
  type KpiPinsStorage,
} from "./kpi-pins";

function memoryStorage(): KpiPinsStorage & { snapshot(): string | null } {
  const values = new Map<string, string>();
  return {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
    removeItem(key) {
      values.delete(key);
    },
    snapshot() {
      return values.get(KPI_PINS_STORAGE_KEY) ?? null;
    },
  };
}

describe("KPI pin parse/serialize", () => {
  it("parses a versioned storage payload and a comma-separated URL flag", () => {
    assert.deepEqual(
      parseKpiPins({
        version: 1,
        pins: ["ops", "sorobanShare", "activeContracts"],
      }),
      ["ops", "sorobanShare", "activeContracts"],
    );
    assert.deepEqual(parseKpiPins("tx,volume,ops"), ["tx", "volume", "ops"]);
  });

  it("ignores invalid stored keys, aliases duplicates, and keeps order", () => {
    assert.deepEqual(
      parseKpiPins({
        version: 1,
        pins: ["ops", "not-a-kpi", "totalOps", 12, "tx", "ops", "volume"],
      }),
      ["ops", "tx", "volume"],
    );
    assert.deepEqual(parseKpiPins("{not-json"), []);
    assert.deepEqual(parseKpiPins({ version: 2, pins: ["ops"] }), []);
    assert.deepEqual(parseKpiPins(null), []);
  });

  it("round-trips serialize helpers", () => {
    const pins: KpiPinId[] = ["sorobanShare", "ops", "volume"];
    assert.equal(
      serializeKpiPins(pins),
      JSON.stringify({ version: 1, pins }),
    );
    assert.equal(serializeKpiPinsParam(pins), "sorobanShare,ops,volume");
    assert.deepEqual(parseKpiPins(serializeKpiPins(pins)), pins);
    assert.deepEqual(parseKpiPins(serializeKpiPinsParam(pins)), pins);
  });

  it("falls back to the default strip when the pin set is empty", () => {
    assert.deepEqual(fallbackKpiPins([]), [...DEFAULT_KPI_PINS]);
    assert.equal(isDefaultKpiPins(DEFAULT_KPI_PINS), true);
    assert.deepEqual(resolveKpiPins({ stored: [] }), [...DEFAULT_KPI_PINS]);
    assert.deepEqual(
      resolveKpiPins({ search: "?kpis=" }),
      [...DEFAULT_KPI_PINS],
    );
    assert.deepEqual(
      resolveKpiPins({ search: "?kpis=nope,also-bad" }),
      [...DEFAULT_KPI_PINS],
    );
  });

  it("prefers the optional URL flag over localStorage", () => {
    assert.deepEqual(
      resolveKpiPins({
        search: "?period=7d&kpis=tx,ops",
        stored: ["volume"],
      }),
      ["tx", "ops"],
    );
    assert.deepEqual(
      resolveKpiPins({ search: "?period=7d", stored: ["activeContracts"] }),
      ["activeContracts"],
    );
    assert.equal(readKpiPinsFromSearch("?period=1d"), null);
  });

  it("restores defaults when storage is cleared", () => {
    const storage = memoryStorage();
    writeKpiPinsToStorage(["ops", "tx"], storage);
    assert.deepEqual(readKpiPinsFromStorage(storage), ["ops", "tx"]);

    writeKpiPinsToStorage(DEFAULT_KPI_PINS, storage);
    assert.equal(storage.snapshot(), null);
    assert.equal(readKpiPinsFromStorage(storage), null);
    assert.deepEqual(
      resolveKpiPins({ stored: readKpiPinsFromStorage(storage) }),
      [...DEFAULT_KPI_PINS],
    );
  });

  it("writes a shareable URL flag and omits it for the default strip", () => {
    const shared = writeKpiPinsToSearch("?period=7d&metric=ops", [
      "ops",
      "volume",
    ]);
    assert.match(shared, /period=7d/);
    assert.match(shared, /kpis=ops%2Cvolume|kpis=ops,volume/);
    assert.deepEqual(readKpiPinsFromSearch(shared), ["ops", "volume"]);

    const cleared = writeKpiPinsToSearch(shared, DEFAULT_KPI_PINS);
    assert.equal(new URLSearchParams(cleared).get("kpis"), null);
  });

  it("toggles pins, reorders with buttons, and hides volume when absent", () => {
    const pinned = toggleKpiPin(DEFAULT_KPI_PINS, "tx");
    assert.equal(pinned.includes("tx"), true);

    const unpinned = toggleKpiPin(["ops"], "ops");
    assert.deepEqual(unpinned, [...DEFAULT_KPI_PINS]);

    const moved = moveKpiPin(["ops", "tx", "volume"], "tx", -1);
    assert.deepEqual(moved, ["tx", "ops", "volume"]);
    assert.deepEqual(moveKpiPin(moved, "tx", -1), moved);

    assert.deepEqual(
      visibleKpiPins(["ops", "volume", "tx"], { tx: true, volume: false }),
      ["ops", "tx"],
    );
    assert.deepEqual(
      visibleKpiPins(["volume"], { tx: false, volume: false }),
      [...DEFAULT_KPI_PINS],
    );
  });
});
