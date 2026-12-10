import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  FILTER_PRESETS_STORAGE_KEY,
  MAX_FILTER_PRESETS,
  deleteFilterPreset,
  isSafePresetId,
  readFilterPresetsFromStorage,
  renameFilterPreset,
  saveFilterPreset,
  writeFilterPresetsToStorage,
} from "./filter-presets";

function createMemoryStorage(initial?: string): Storage {
  const map = new Map<string, string>();
  if (initial !== undefined) map.set(FILTER_PRESETS_STORAGE_KEY, initial);
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
    clear: () => map.clear(),
    key: (i) => Array.from(map.keys())[i] ?? null,
    get length() {
      return map.size;
    },
  };
}

describe("filter presets storage & CRUD", () => {
  it("handles corrupt storage gracefully without crashing", () => {
    const broken = createMemoryStorage("{not valid json!!!");
    assert.deepEqual(readFilterPresetsFromStorage(broken), []);

    const wrongVersion = createMemoryStorage(
      JSON.stringify({ version: 99, presets: [{ id: "x", name: "y" }] }),
    );
    assert.deepEqual(readFilterPresetsFromStorage(wrongVersion), []);
  });

  it("saves, applies, renames, deletes, and enforces MAX_FILTER_PRESETS", () => {
    const storage = createMemoryStorage();
    let list = readFilterPresetsFromStorage(storage);

    const first = saveFilterPreset({
      name: "DEX + Anchor",
      excludedCategories: ["payments"],
      protocolTags: ["dex", "anchor"],
      presets: list,
    });
    assert.equal(first.ok, true);
    if (!first.ok) return;
    list = first.presets;
    writeFilterPresetsToStorage(list, storage);
    assert.equal(readFilterPresetsFromStorage(storage).length, 1);

    const dup = saveFilterPreset({
      name: "dex + anchor",
      excludedCategories: [],
      protocolTags: [],
      presets: list,
    });
    assert.equal(dup.ok, false);

    const renamed = renameFilterPreset({
      id: first.saved.id,
      newName: "Weekly DeFi",
      presets: list,
    });
    assert.equal(renamed.ok, true);
    if (renamed.ok) {
      list = renamed.presets;
      assert.equal(list[0].name, "Weekly DeFi");
    }

    // Fill to MAX_FILTER_PRESETS
    for (let i = list.length; i < MAX_FILTER_PRESETS; i++) {
      const next = saveFilterPreset({
        name: `Preset ${i + 1}`,
        excludedCategories: [],
        protocolTags: ["dex"],
        presets: list,
      });
      assert.equal(next.ok, true);
      if (next.ok) list = next.presets;
    }

    const overflow = saveFilterPreset({
      name: "One too many",
      excludedCategories: [],
      protocolTags: [],
      presets: list,
    });
    assert.equal(overflow.ok, false);

    const afterDelete = deleteFilterPreset(list[0].id, list);
    assert.equal(afterDelete.length, MAX_FILTER_PRESETS - 1);
  });

  it("validates URL-safe preset IDs only", () => {
    assert.equal(isSafePresetId("fp_123abc"), true);
    assert.equal(isSafePresetId("bad id with spaces"), false);
    assert.equal(isSafePresetId("../xss"), false);
  });
});
