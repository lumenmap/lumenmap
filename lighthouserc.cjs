/**
 * Lighthouse CI smoke for the fixture homepage (issue #705).
 *
 * Runs against the production server in fixture mode: deterministic data, no
 * GCP credentials, no BigQuery. See docs/lighthouse-ci.md for the budgets and
 * how to run it locally.
 */
const port = Number(process.env.LHCI_PORT ?? 3200);
const url = `http://127.0.0.1:${port}/`;

// Fixture mode; credentials are blanked so the run can never depend on them.
const serverEnv = [
  "LUMENMAP_DATA_SOURCE=fixture",
  "PLAYWRIGHT_TEST=true",
  "GOOGLE_APPLICATION_CREDENTIALS=",
  "GCP_SERVICE_ACCOUNT_KEY=",
].join(" ");

module.exports = {
  ci: {
    collect: {
      url: [url],
      numberOfRuns: 3,
      startServerCommand: `${serverEnv} npm run start -- -p ${port}`,
      startServerReadyPattern: "Ready in",
      startServerReadyTimeout: 120000,
      settings: {
        preset: "desktop",
        // Keep the run offline-safe and comparable between machines.
        onlyCategories: ["performance", "accessibility", "best-practices"],
        chromeFlags: "--headless=new --no-sandbox --disable-gpu",
        // Never let a third-party request decide the result: the fixture
        // server is plain http on 127.0.0.1, everything else is blocked.
        blockedUrlPatterns: ["https://*"],
      },
    },
    assert: {
      // Median of the runs is asserted, which absorbs one slow run.
      assertions: {
        "categories:performance": ["error", { minScore: 0.7, aggregationMethod: "median" }],
        "categories:accessibility": ["error", { minScore: 0.9, aggregationMethod: "median" }],
        "categories:best-practices": ["error", { minScore: 0.9, aggregationMethod: "median" }],
      },
    },
    upload: {
      target: "filesystem",
      outputDir: ".lighthouseci/reports",
      reportFilenamePattern: "homepage-%%DATETIME%%.report.%%EXTENSION%%",
    },
  },
};
