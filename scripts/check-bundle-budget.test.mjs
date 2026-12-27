import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, it } from "node:test";
import {
  collectRouteChunks,
  evaluateBudget,
  measureRoute,
  normalizeChunkPath,
  routeToManifestKey,
  run,
} from "./check-bundle-budget.mjs";

const tmpDirs = [];

afterEach(() => {
  for (const dir of tmpDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/**
 * Writes a minimal fake `.next` directory. `chunks` maps a chunk file name to
 * its size in (incompressible) bytes, so gzip size is close to the raw size.
 */
function fixtureBuild({ shared, route, other = {}, routePath = "/" }) {
  const root = mkdtempSync(path.join(os.tmpdir(), "bundle-budget-"));
  tmpDirs.push(root);
  const buildDir = path.join(root, ".next");
  const chunkDir = path.join(buildDir, "static", "chunks");
  mkdirSync(chunkDir, { recursive: true });

  for (const [name, bytes] of Object.entries({ ...shared, ...route, ...other })) {
    writeFileSync(path.join(chunkDir, name), randomBytes(bytes));
  }
  writeFileSync(
    path.join(buildDir, "build-manifest.json"),
    JSON.stringify({ rootMainFiles: Object.keys(shared).map((n) => `static/chunks/${n}`) }),
  );

  const key = routeToManifestKey(routePath);
  const manifestFile = path.join(
    buildDir,
    "server",
    "app",
    `${key}_client-reference-manifest.js`,
  );
  mkdirSync(path.dirname(manifestFile), { recursive: true });
  const names = Object.keys(route);
  const manifest = {
    clientModules: {
      // The same chunk is referenced by several modules in real builds.
      "module-a": { id: 1, chunks: names.map((n) => `/_next/static/chunks/${n}`) },
      "module-b": { id: 2, chunks: names.slice(0, 1).map((n) => `/_next/static/chunks/${n}`) },
    },
    entryJSFiles: { "[project]/app/page": names.map((n) => `static/chunks/${n}`) },
    entryCSSFiles: { "[project]/app/page": [{ path: "static/chunks/app.css" }] },
  };
  writeFileSync(
    manifestFile,
    `globalThis.__RSC_MANIFEST = globalThis.__RSC_MANIFEST || {};\nglobalThis.__RSC_MANIFEST["/${key}"] = ${JSON.stringify(manifest)};\n`,
  );

  return { root, buildDir };
}

function writeConfig(root, config) {
  writeFileSync(path.join(root, "bundle-budget.json"), JSON.stringify(config));
}

function runIn(root, argv = []) {
  const out = [];
  const err = [];
  const code = run(argv, {
    cwd: root,
    log: (line) => out.push(line),
    error: (line) => err.push(line),
  });
  return { code, out: out.join("\n"), err: err.join("\n") };
}

describe("path helpers", () => {
  it("maps routes to client-reference manifest keys", () => {
    assert.equal(routeToManifestKey("/"), "page");
    assert.equal(routeToManifestKey("/flow"), "flow/page");
    assert.equal(routeToManifestKey("/flow/corridors/"), "flow/corridors/page");
  });

  it("normalizes chunk paths from both manifests", () => {
    assert.equal(normalizeChunkPath("/_next/static/chunks/a.js"), "static/chunks/a.js");
    assert.equal(normalizeChunkPath("static/chunks/a.js"), "static/chunks/a.js");
    assert.equal(normalizeChunkPath("/_next/static/chunks/a.js?dpl=1"), "static/chunks/a.js");
  });
});

describe("collectRouteChunks", () => {
  it("counts shared and route chunks once and ignores other routes", () => {
    const { buildDir } = fixtureBuild({
      shared: { "runtime.js": 1000 },
      route: { "dashboard.js": 2000, "charts.js": 3000 },
      other: { "flow-only.js": 50_000 },
    });
    const chunks = collectRouteChunks(buildDir, "/");
    assert.deepEqual(
      chunks.map((c) => c.file),
      ["static/chunks/charts.js", "static/chunks/dashboard.js", "static/chunks/runtime.js"],
    );
    assert.deepEqual(chunks.filter((c) => c.shared).map((c) => c.file), [
      "static/chunks/runtime.js",
    ]);
  });
});

describe("measureRoute", () => {
  it("sums raw and gzip sizes of the route's chunks only", () => {
    const { buildDir } = fixtureBuild({
      shared: { "runtime.js": 1000 },
      route: { "dashboard.js": 2000 },
      other: { "server-only.js": 80_000 },
    });
    const measurement = measureRoute(buildDir, "/");
    assert.equal(measurement.rawBytes, 3000);
    // Random bytes do not compress; gzip adds a small header per file.
    assert.ok(measurement.gzipBytes >= 3000 && measurement.gzipBytes < 3200);
  });
});

describe("evaluateBudget", () => {
  it("passes at the limit and fails one byte over", () => {
    assert.equal(evaluateBudget({ gzipBytes: 2048 }, 2).ok, true);
    const over = evaluateBudget({ gzipBytes: 2049 }, 2);
    assert.equal(over.ok, false);
    assert.equal(over.overBytes, 1);
  });
});

describe("CLI", () => {
  it("exits 0 when the route is within budget", () => {
    const { root } = fixtureBuild({
      shared: { "runtime.js": 1000 },
      route: { "dashboard.js": 2000 },
    });
    writeConfig(root, { route: "/", maxGzipKb: 10 });
    const result = runIn(root);
    assert.equal(result.code, 0, result.err);
    assert.match(result.out, /OK: /);
  });

  it("exits 1 on an over-budget fixture and names the largest chunk", () => {
    const { root } = fixtureBuild({
      shared: { "runtime.js": 1000 },
      route: { "dashboard.js": 2000, "huge-chart.js": 60_000 },
    });
    writeConfig(root, { route: "/", maxGzipKb: 10 });
    const result = runIn(root);
    assert.equal(result.code, 1);
    assert.match(result.out, /FAIL: .* over budget/);
    assert.match(result.out, /huge-chart\.js/);
    assert.match(result.out, /docs\/bundle-budget\.md/);
  });

  it("exits 1 when the threshold is lowered with --max-gzip-kb", () => {
    const { root } = fixtureBuild({
      shared: { "runtime.js": 1000 },
      route: { "dashboard.js": 2000 },
    });
    writeConfig(root, { route: "/", maxGzipKb: 10 });
    assert.equal(runIn(root).code, 0);
    assert.equal(runIn(root, ["--max-gzip-kb", "1"]).code, 1);
  });

  it("is not affected by chunks that only other routes or the server use", () => {
    const { root } = fixtureBuild({
      shared: { "runtime.js": 1000 },
      route: { "dashboard.js": 2000 },
      other: { "flow-only.js": 500_000 },
    });
    writeConfig(root, { route: "/", maxGzipKb: 10 });
    assert.equal(runIn(root).code, 0);
  });

  it("emits machine-readable output with --json", () => {
    const { root } = fixtureBuild({
      shared: { "runtime.js": 1000 },
      route: { "dashboard.js": 2000 },
    });
    writeConfig(root, { route: "/", maxGzipKb: 10 });
    const parsed = JSON.parse(runIn(root, ["--json"]).out);
    assert.equal(parsed.route, "/");
    assert.equal(parsed.ok, true);
    assert.equal(parsed.chunks.length, 2);
  });

  it("exits 2 with a hint when there is no build", () => {
    const root = mkdtempSync(path.join(os.tmpdir(), "bundle-budget-"));
    tmpDirs.push(root);
    writeConfig(root, { route: "/", maxGzipKb: 10 });
    const result = runIn(root);
    assert.equal(result.code, 2);
    assert.match(result.err, /npm run build/);
  });

  it("exits 2 on an invalid config or a missing chunk file", () => {
    const { root, buildDir } = fixtureBuild({
      shared: { "runtime.js": 1000 },
      route: { "dashboard.js": 2000 },
    });
    writeConfig(root, { route: "/", maxGzipKb: 0 });
    assert.equal(runIn(root).code, 2);

    writeConfig(root, { route: "/", maxGzipKb: 10 });
    rmSync(path.join(buildDir, "static", "chunks", "dashboard.js"));
    const result = runIn(root);
    assert.equal(result.code, 2);
    assert.match(result.err, /dashboard\.js/);
  });

  it("exits 2 when the configured route was not built", () => {
    const { root } = fixtureBuild({
      shared: { "runtime.js": 1000 },
      route: { "dashboard.js": 2000 },
    });
    writeConfig(root, { route: "/does-not-exist", maxGzipKb: 10 });
    assert.equal(runIn(root).code, 2);
  });
});
