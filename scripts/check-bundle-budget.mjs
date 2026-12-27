#!/usr/bin/env node
/**
 * Client JS bundle-size budget for the main dashboard route (issue #704).
 *
 * Reads the production build output in `.next/` and sums the JavaScript a
 * browser downloads to render a route on first load:
 *
 *   - the shared runtime/framework chunks (`rootMainFiles` in
 *     `.next/build-manifest.json`), and
 *   - every chunk referenced by the route's client-reference manifest
 *     (`.next/server/app/<route>/page_client-reference-manifest.js`).
 *
 * Server bundles, source maps, CSS and chunks that only other routes use are
 * not counted, so unrelated server-side changes cannot trip the check.
 * Sizes are measured gzip-compressed (level 9), which is deterministic for a
 * given build and close to what is sent over the wire.
 *
 * No network and no GCP credentials are needed: it only reads files that
 * `npm run build` wrote.
 *
 * Usage:
 *   node scripts/check-bundle-budget.mjs [--dir .next] [--config bundle-budget.json]
 *                                        [--max-gzip-kb <n>] [--json]
 *
 * Exit codes: 0 within budget, 1 over budget, 2 usage or build-output error.
 */

import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { gzipSync } from "node:zlib";

const KB = 1024;

export class BundleBudgetError extends Error {}

/** "/" -> "page", "/flow" -> "flow/page". */
export function routeToManifestKey(route) {
  const trimmed = String(route).replace(/^\/+|\/+$/g, "");
  return trimmed ? `${trimmed}/page` : "page";
}

function readJson(file) {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    throw new BundleBudgetError(`Cannot read ${file}: ${error.message}`);
  }
}

/**
 * The client-reference manifest is a script that assigns to
 * `globalThis.__RSC_MANIFEST[...]`. Evaluate it in an empty context.
 */
export function loadClientReferenceManifest(file) {
  if (!existsSync(file)) {
    throw new BundleBudgetError(
      `Missing ${file}. Run \`npm run build\` first, and check the route in the budget config.`,
    );
  }
  const sandbox = { globalThis: {} };
  sandbox.globalThis = sandbox;
  try {
    vm.runInNewContext(readFileSync(file, "utf8"), sandbox, { timeout: 2000 });
  } catch (error) {
    throw new BundleBudgetError(`Cannot evaluate ${file}: ${error.message}`);
  }
  const manifests = sandbox.__RSC_MANIFEST ?? {};
  const entries = Object.values(manifests);
  if (entries.length === 0) {
    throw new BundleBudgetError(`${file} did not define a client manifest.`);
  }
  return entries[0];
}

/** "/_next/static/chunks/a.js" or "static/chunks/a.js" -> "static/chunks/a.js". */
export function normalizeChunkPath(chunk) {
  const clean = decodeURI(String(chunk).split("?")[0]);
  const marker = clean.indexOf("static/");
  return marker === -1 ? clean.replace(/^\/+/, "") : clean.slice(marker);
}

/** Unique first-load JS files for a route, relative to the build directory. */
export function collectRouteChunks(buildDir, route) {
  const buildManifest = readJson(path.join(buildDir, "build-manifest.json"));
  const shared = (buildManifest.rootMainFiles ?? []).map(normalizeChunkPath);

  const manifestFile = path.join(
    buildDir,
    "server",
    "app",
    `${routeToManifestKey(route)}_client-reference-manifest.js`,
  );
  const manifest = loadClientReferenceManifest(manifestFile);

  const routeChunks = [];
  for (const mod of Object.values(manifest.clientModules ?? {})) {
    for (const chunk of mod.chunks ?? []) routeChunks.push(chunk);
  }
  for (const files of Object.values(manifest.entryJSFiles ?? {})) {
    for (const chunk of files ?? []) routeChunks.push(chunk);
  }

  const sharedSet = new Set(shared);
  const all = new Set(shared);
  for (const chunk of routeChunks) {
    const normalized = normalizeChunkPath(chunk);
    if (normalized.endsWith(".js")) all.add(normalized);
  }
  return [...all].sort().map((file) => ({ file, shared: sharedSet.has(file) }));
}

export function measureRoute(buildDir, route) {
  const chunks = collectRouteChunks(buildDir, route).map((chunk) => {
    const absolute = path.join(buildDir, chunk.file);
    if (!existsSync(absolute)) {
      throw new BundleBudgetError(
        `Chunk ${chunk.file} is listed in the build manifests but missing from ${buildDir}.`,
      );
    }
    const source = readFileSync(absolute);
    return {
      ...chunk,
      rawBytes: statSync(absolute).size,
      gzipBytes: gzipSync(source, { level: 9 }).length,
    };
  });
  return {
    route,
    chunks,
    rawBytes: chunks.reduce((sum, c) => sum + c.rawBytes, 0),
    gzipBytes: chunks.reduce((sum, c) => sum + c.gzipBytes, 0),
  };
}

export function loadBudgetConfig(file) {
  const config = readJson(file);
  if (typeof config.route !== "string" || !config.route.startsWith("/")) {
    throw new BundleBudgetError(`${file}: "route" must be a path starting with "/".`);
  }
  if (!(Number.isFinite(config.maxGzipKb) && config.maxGzipKb > 0)) {
    throw new BundleBudgetError(`${file}: "maxGzipKb" must be a positive number.`);
  }
  return config;
}

export function evaluateBudget(measurement, maxGzipKb) {
  const maxBytes = Math.round(maxGzipKb * KB);
  return {
    ok: measurement.gzipBytes <= maxBytes,
    maxBytes,
    overBytes: Math.max(0, measurement.gzipBytes - maxBytes),
    headroomBytes: Math.max(0, maxBytes - measurement.gzipBytes),
  };
}

export const formatKb = (bytes) => `${(bytes / KB).toFixed(1)} kB`;

export function formatReport(measurement, verdict, config) {
  const lines = [];
  lines.push(`Client JS budget for route ${measurement.route}`);
  lines.push(
    `  first-load JS: ${formatKb(measurement.gzipBytes)} gzip (${formatKb(measurement.rawBytes)} raw) in ${measurement.chunks.length} chunks`,
  );
  lines.push(`  budget:        ${formatKb(verdict.maxBytes)} gzip`);
  if (config?.baseline?.gzipKb) {
    lines.push(
      `  baseline:      ${Number(config.baseline.gzipKb).toFixed(1)} kB gzip (recorded ${config.baseline.recorded ?? "n/a"})`,
    );
  }
  lines.push("");
  lines.push("  Largest chunks (gzip):");
  const largest = [...measurement.chunks]
    .sort((a, b) => b.gzipBytes - a.gzipBytes)
    .slice(0, 8);
  for (const chunk of largest) {
    lines.push(
      `    ${formatKb(chunk.gzipBytes).padStart(10)}  ${chunk.file}${chunk.shared ? "  (shared runtime)" : ""}`,
    );
  }
  lines.push("");
  if (verdict.ok) {
    lines.push(`OK: ${formatKb(verdict.headroomBytes)} under budget.`);
  } else {
    lines.push(
      `FAIL: ${formatKb(verdict.overBytes)} over budget. Reduce the client bundle (lazy-load the chart, drop the dependency), or raise "maxGzipKb" in bundle-budget.json with a rationale. See docs/bundle-budget.md.`,
    );
  }
  return lines.join("\n");
}

function parseArgs(argv) {
  const args = { dir: ".next", config: "bundle-budget.json", json: false, maxGzipKb: null };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const value = () => {
      i += 1;
      if (argv[i] === undefined) throw new BundleBudgetError(`${arg} needs a value.`);
      return argv[i];
    };
    if (arg === "--dir") args.dir = value();
    else if (arg === "--config") args.config = value();
    else if (arg === "--json") args.json = true;
    else if (arg === "--max-gzip-kb") {
      args.maxGzipKb = Number(value());
      if (!(Number.isFinite(args.maxGzipKb) && args.maxGzipKb > 0)) {
        throw new BundleBudgetError("--max-gzip-kb must be a positive number.");
      }
    } else throw new BundleBudgetError(`Unknown argument: ${arg}`);
  }
  return args;
}

export function run(argv, { cwd = process.cwd(), log = console.log, error = console.error } = {}) {
  try {
    const args = parseArgs(argv);
    const config = loadBudgetConfig(path.resolve(cwd, args.config));
    const buildDir = path.resolve(cwd, args.dir);
    if (!existsSync(path.join(buildDir, "build-manifest.json"))) {
      throw new BundleBudgetError(
        `No production build found in ${buildDir}. Run \`npm run build\` first.`,
      );
    }
    const measurement = measureRoute(buildDir, config.route);
    const verdict = evaluateBudget(measurement, args.maxGzipKb ?? config.maxGzipKb);
    if (args.json) {
      log(JSON.stringify({ ...measurement, ...verdict }, null, 2));
    } else {
      log(formatReport(measurement, verdict, config));
    }
    return verdict.ok ? 0 : 1;
  } catch (err) {
    if (err instanceof BundleBudgetError) {
      error(`bundle-budget: ${err.message}`);
      return 2;
    }
    throw err;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  process.exit(run(process.argv.slice(2)));
}
