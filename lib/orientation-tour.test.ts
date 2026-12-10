import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ORIENTATION_TOUR_STEPS,
  ORIENTATION_TOUR_STORAGE_KEY,
  readTourSeen,
  writeTourSeen,
} from "./orientation-tour";

function createMemoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
    clear: () => data.clear(),
    key: (i) => Array.from(data.keys())[i] ?? null,
    get length() {
      return data.size;
    },
  };
}

describe("dashboard orientation tour steps & storage (#603)", () => {
  it("defines the 4-step period -> treemap -> detail -> export flow", () => {
    assert.deepEqual(
      ORIENTATION_TOUR_STEPS.map((s) => s.id),
      ["period", "treemap", "detail", "export"],
    );
  });

  it("persists and resets seen flag cleanly without throwing", () => {
    const storage = createMemoryStorage();
    assert.equal(readTourSeen(storage), false);
    writeTourSeen(true, storage);
    assert.equal(storage.getItem(ORIENTATION_TOUR_STORAGE_KEY), "seen");
    assert.equal(readTourSeen(storage), true);
    writeTourSeen(false, storage);
    assert.equal(readTourSeen(storage), false);
  });
});
