# Client JS bundle budget

The dashboard route (`/`) has a budget for the JavaScript a browser downloads
on first load. CI fails when a change pushes the route over it, so growth is a
decision instead of an accident.

## What is measured

`scripts/check-bundle-budget.mjs` reads the production build in `.next/` and
adds up, gzip-compressed:

- the shared runtime and framework chunks (`rootMainFiles` in
  `.next/build-manifest.json`), and
- every chunk referenced by the route's client-reference manifest
  (`.next/server/app/page_client-reference-manifest.js`).

Not counted: server bundles, source maps, CSS, images, the legacy `nomodule`
polyfill chunk (modern browsers never download it), and chunks that only
other routes use. A server-only change therefore cannot trip the check.

The measured list matches the `<script>` tags of the served page (checked
against a fixture-mode production server when the check was added).

The check reads build output only. It needs no network and no GCP credentials.

## Current budget

| | gzip |
| --- | --- |
| Baseline (recorded 2026-12-27) | 1169.1 kB |
| Budget (`maxGzipKb`) | 1230 kB |

The budget is the baseline plus about 5% headroom, which absorbs small
differences between build environments. Both numbers live in
[`bundle-budget.json`](../bundle-budget.json).

The baseline is dominated by one chunk of about 814 kB gzip. Bringing it down
is tracked separately; this check only stops it from growing unnoticed.

## Running it locally

```bash
npm run build
npm run bundle:check
```

The report lists the largest chunks. Useful flags:

```bash
# Try a different limit without editing the config (exit code 1 when over).
node scripts/check-bundle-budget.mjs --max-gzip-kb 500

# Machine-readable output with every chunk.
node scripts/check-bundle-budget.mjs --json
```

Exit codes: `0` within budget, `1` over budget, `2` missing build or invalid
config.

The script itself is covered by `npm run test:bundle-budget`, which builds
small fake `.next` directories, including an over-budget one.

## When the check fails

1. Read the "Largest chunks" list and compare with `--json` output from
   `main` to find what grew.
2. Prefer shrinking: lazy-load a chart with `next/dynamic`, import a single
   function instead of a whole library, or drop the dependency.
3. If the growth is justified, a maintainer raises `maxGzipKb` in
   `bundle-budget.json` in the same pull request, updates `baseline` (size,
   date, and a one-line `note` with the rationale), and updates the table
   above.

Lowering the budget after an optimisation follows the same steps.
