import assert from "node:assert";
import { describe, it } from "node:test";
import { buildFixtureDataset } from "../hubble/fixture";
import { buildWeeklySummaryMarkdown } from "./weekly-markdown";

describe("buildWeeklySummaryMarkdown", () => {
  it("builds a deterministic Markdown summary from fixture data with period bounds and methodology version", () => {
    const fixture = buildFixtureDataset("7d");
    const md = buildWeeklySummaryMarkdown(fixture, {
      methodologyVersion: "1.2.0",
      previousTotalOps: 700_000,
    });

    assert(md.includes("# LumenMap Weekly Network Summary"));
    assert(md.includes(`\`${fixture.start}\` to \`${fixture.end}\` (7d)`));
    assert(md.includes("**Methodology version:** `1.2.0`"));
    assert(md.includes("fixture (sample data, no GCP)"));
    assert(md.includes("**Total operations:** 788,000 (+88,000 (+12.6%) vs prior period)"));
    assert(md.includes("`invoke_host_function`: 420,000 ops"));
  });

  it("handles empty categories and omitted delta gracefully", () => {
    const md = buildWeeklySummaryMarkdown({
      period: "7d",
      start: "2026-02-01T00:00:00.000Z",
      end: "2026-02-07T23:59:59.999Z",
      source: "live",
      categories: [],
    });

    assert(md.includes("**Methodology version:** `1.0.0`"));
    assert(md.includes("No category data available for this period."));
  });
});
