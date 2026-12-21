import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { entityRegistrySchema } from "../lib/schemas/entities.mjs";
import { validateEntities } from "./validate-entities.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const address = "CAG5LRYQ5JVEUI5TEID72EYOVX44TTUJT5BQR2J6J77FH65PCCFAJDDH";
const account = "GA5ZSEJYB37JRC5AVCIA5MOP4RHTM335X2KGX3IHOJAPP5RE34K4KZVN";
const valid = { name: "SoroSwap Router", category: "defi", protocol: "SoroSwap", tag: "dex" };

test("the current curated registry passes", () => {
  assert.deepEqual(validateEntities(readFileSync(new URL("../data/entities.json", import.meta.url), "utf8")), []);
});

test("valid entries pass", () => {
  assert.deepEqual(validateEntities(JSON.stringify({ [address]: valid })), []);
  assert.deepEqual(validateEntities(JSON.stringify({ [account]: { ...valid, tag: undefined } })), []);
  assert.equal(entityRegistrySchema.safeParse({ [address]: valid }).success, true);
  assert.equal(entityRegistrySchema.safeParse({ [account]: { ...valid, tag: undefined } }).success, true);
});

test("invalid fixture fails the command with actionable errors", () => {
  const result = spawnSync(process.execPath, ["scripts/validate-entities.mjs", "scripts/fixtures/entities-invalid.json"], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /entities-invalid\.json:8: GINVALID: Duplicate address \(first defined on line 2\)/);
  assert.match(result.stderr, /entities-invalid\.json:8: GINVALID: name must be a non-empty string/);
  assert.match(result.stderr, /entities-invalid\.json:8: GINVALID: category must be one of/);
  assert.match(result.stderr, /address must be a 56-character/);
  assert.match(result.stderr, /protocol must be a non-empty string/);
  assert.match(result.stderr, /tag must be one of/);
});

test("unknown and non-string tags fail", () => {
  for (const tag of ["lending", "DEX", "", null, 7]) {
    const entity = { ...valid, tag };
    assert.match(validateEntities(JSON.stringify({ [address]: entity })).join("\n"), /tag must be one of/);
  }
});

test("duplicate top-level addresses fail even when JSON.parse would overwrite one", () => {
  const source = `{ "${address}": ${JSON.stringify(valid)}, "${address}": ${JSON.stringify(valid)} }`;
  assert.match(validateEntities(source).join("\n"), /1: .*Duplicate address \(first defined on line 1\)/);
});

test("malformed data and missing fields fail", () => {
  assert.match(validateEntities("[").join("\n"), /Invalid JSON/);
  assert.match(validateEntities("[]").join("\n"), /Registry must be an object/);
  assert.match(validateEntities(JSON.stringify({ [address]: null })).join("\n"), /entity must be an object/);
  assert.match(validateEntities(JSON.stringify({ [address]: { name: " ", category: "defi", protocol: 42 } })).join("\n"), /name must be a non-empty string/);
  assert.equal(entityRegistrySchema.safeParse({ [address]: { ...valid, category: "unknown" } }).success, false);
  assert.equal(entityRegistrySchema.safeParse({ GINVALID: valid }).success, false);
});
