# Lighthouse CI smoke

A Lighthouse run against the fixture homepage gates basic performance,
accessibility and best-practice regressions in CI. It is a smoke check, not
real-user monitoring: one page, lab conditions, deterministic data.

## What runs

- Target: `/` on the production server (`next start`) in fixture mode
  (`LUMENMAP_DATA_SOURCE=fixture`). No GCP credentials and no BigQuery; the
  credential variables are blanked for the run.
- Tool: `@lhci/cli` 0.18.0, pinned in the `lighthouse` npm script and fetched
  with `npx`, so it is not part of the app's dependency tree.
- Three runs with the desktop preset; the median is asserted.
- Requests to `https://` origins are blocked, so a slow or failing third party
  cannot change the result.

Configuration lives in [`lighthouserc.cjs`](../lighthouserc.cjs).

## Budgets

| Category | Minimum score (median) | Measured when added (2026-12-27, local) |
| --- | --- | --- |
| Performance | 0.70 | 0.98 |
| Accessibility | 0.90 | 0.91 |
| Best practices | 0.90 | 1.00 |

Performance has the most headroom because CI runners are slower and noisier
than a developer machine. Accessibility is close to its floor on purpose: a
new accessibility failure on the homepage should fail the check.

To change a budget, edit the `assertions` in `lighthouserc.cjs` and this
table in the same pull request, with the reason in the description.

## Running it locally

Requires Chrome or Chromium installed, and Node 22.19 or newer for
Lighthouse 13.

```bash
npm run build
npm run lighthouse
```

The server is started and stopped by Lighthouse CI on port 3200. Use another
port with `LHCI_PORT=3300 npm run lighthouse`.

Reports (HTML and JSON, one pair per run) are written to
`.lighthouseci/reports/`, which is git-ignored. Open an HTML file in a browser
to see the failing audits.

## In CI

The `Lighthouse` workflow (`.github/workflows/lighthouse.yml`) runs on pull
requests and on pushes to `main`. The `.lighthouseci` directory is uploaded as
the `lighthouse-reports` artifact on every run, including failed ones, so a
failure can be inspected without re-running locally.

If the job fails:

1. Download the `lighthouse-reports` artifact and open an HTML report.
2. The job log names the category that fell below its minimum.
3. Fix the regression, or adjust the budget as described above.
