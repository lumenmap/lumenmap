import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  A11Y_ALLOWLIST,
  evaluateA11yAudit,
  validateAllowlistEntries,
  type A11yViolation,
} from "./audit-policy";

describe("accessibility audit policy & allowlist (#601)", () => {
  it("fails build on critical or serious un-allowlisted violations (dry-run simulation)", () => {
    const violations: A11yViolation[] = [
      {
        id: "image-alt",
        impact: "critical",
        description: "Images must have alternate text",
        route: "/overview",
        nodes: ['<img src="/logo.png">'],
      },
      {
        id: "minor-style",
        impact: "minor",
        description: "Advisory style note",
        route: "/overview",
        nodes: ["<div>"],
      },
    ];

    const result = evaluateA11yAudit(violations, A11Y_ALLOWLIST);
    assert.equal(result.passed, false);
    assert.equal(result.blockingViolations.length, 1);
    assert.equal(result.blockingViolations[0].id, "image-alt");
  });

  it("ignores allowlisted serious violations only when rationale is valid", () => {
    const violations: A11yViolation[] = [
      {
        id: "color-contrast",
        impact: "serious",
        description: "Contrast ratio below threshold",
        route: "/treemap",
        nodes: ["<span>"],
      },
    ];

    const missingRationale = validateAllowlistEntries([
      { ruleId: "color-contrast", routePattern: "/treemap", rationale: "" },
    ]);
    assert.equal(missingRationale.length, 1);

    const allowed = evaluateA11yAudit(violations, [
      {
        ruleId: "color-contrast",
        routePattern: "/treemap",
        rationale: "Tracked under palette contrast audit follow-up issue",
      },
    ]);
    assert.equal(allowed.passed, true);
    assert.equal(allowed.ignoredCount, 1);
  });
});
