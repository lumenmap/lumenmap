import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  REDUCED_DATA_MEDIA_QUERY,
  detectReducedDataHint,
  parseReducedDataPreference,
  resolveReducedData,
  writeReducedDataSearch,
} from "./reduced-data";

describe("parseReducedDataPreference", () => {
  it("accepts only the two known values", () => {
    assert.equal(parseReducedDataPreference("reduced"), "reduced");
    assert.equal(parseReducedDataPreference("full"), "full");
    for (const value of ["", "1", "true", "REDUCED", "reduce", null, undefined]) {
      assert.equal(parseReducedDataPreference(value), null);
    }
  });
});

describe("resolveReducedData", () => {
  it("defaults to the full dashboard", () => {
    assert.deepEqual(resolveReducedData({}), { reduced: false, source: "default" });
  });

  it("follows the browser hint when there is no explicit preference", () => {
    assert.deepEqual(resolveReducedData({ hint: true }), {
      reduced: true,
      source: "hint",
    });
  });

  it("lets the stored preference override the hint in both directions", () => {
    assert.deepEqual(resolveReducedData({ storedValue: "full", hint: true }), {
      reduced: false,
      source: "storage",
    });
    assert.deepEqual(resolveReducedData({ storedValue: "reduced", hint: false }), {
      reduced: true,
      source: "storage",
    });
  });

  it("lets the URL override the stored preference and the hint", () => {
    assert.deepEqual(
      resolveReducedData({ urlValue: "full", storedValue: "reduced", hint: true }),
      { reduced: false, source: "url" },
    );
    assert.deepEqual(
      resolveReducedData({ urlValue: "reduced", storedValue: "full" }),
      { reduced: true, source: "url" },
    );
  });

  it("ignores unknown URL and storage values", () => {
    assert.deepEqual(
      resolveReducedData({ urlValue: "yes", storedValue: "on", hint: false }),
      { reduced: false, source: "default" },
    );
    assert.deepEqual(
      resolveReducedData({ urlValue: "yes", storedValue: "reduced" }),
      { reduced: true, source: "storage" },
    );
  });
});

describe("writeReducedDataSearch", () => {
  it("adds the parameter and keeps the other ones", () => {
    assert.equal(
      writeReducedDataSearch("?period=7d&metric=ops", "reduced", false),
      "?period=7d&metric=ops&data=reduced",
    );
  });

  it("drops the parameter when returning to the default", () => {
    assert.equal(
      writeReducedDataSearch("?period=7d&data=reduced", "full", false),
      "?period=7d",
    );
    assert.equal(writeReducedDataSearch("?data=reduced", "full", false), "");
  });

  it("writes an explicit full when it has to override the browser hint", () => {
    assert.equal(
      writeReducedDataSearch("?period=7d", "full", true),
      "?period=7d&data=full",
    );
  });

  it("replaces an existing value instead of duplicating it", () => {
    assert.equal(
      writeReducedDataSearch("data=full&q=blend", "reduced", true),
      "?data=reduced&q=blend",
    );
  });
});

describe("detectReducedDataHint", () => {
  it("is false without any signal", () => {
    assert.equal(detectReducedDataHint({}), false);
    assert.equal(
      detectReducedDataHint({
        navigator: { connection: { saveData: false } },
        matchMedia: () => ({ matches: false }),
      }),
      false,
    );
  });

  it("detects Save-Data", () => {
    assert.equal(
      detectReducedDataHint({ navigator: { connection: { saveData: true } } }),
      true,
    );
  });

  it("detects prefers-reduced-data", () => {
    const queries: string[] = [];
    assert.equal(
      detectReducedDataHint({
        matchMedia: (query) => {
          queries.push(query);
          return { matches: true };
        },
      }),
      true,
    );
    assert.deepEqual(queries, [REDUCED_DATA_MEDIA_QUERY]);
  });

  it("survives a matchMedia that throws", () => {
    assert.equal(
      detectReducedDataHint({
        matchMedia: () => {
          throw new Error("unsupported");
        },
      }),
      false,
    );
  });
});
