/**
 * Accessibility audit policy & documented exception allowlist (#601).
 */

export type A11yImpact = "minor" | "moderate" | "serious" | "critical";

export interface A11yViolation {
  id: string;
  impact: A11yImpact;
  description: string;
  route: string;
  nodes: string[];
}

export interface A11yAllowlistEntry {
  ruleId: string;
  routePattern: string;
  /** Required human rationale explaining why this exception is temporarily tolerated. */
  rationale: string;
}

/**
 * Known temporary exceptions. Every entry MUST carry a non-empty `rationale`
 * explaining scope and remediation plan.
 */
export const A11Y_ALLOWLIST: A11yAllowlistEntry[] = [
  {
    ruleId: "color-contrast",
    routePattern: "/",
    rationale:
      "Active tab button styling ('Volume & Category', 3.82:1) is temporarily allowlisted pending brand accent contrast palette update.",
  },
];

export const FAILING_IMPACTS: ReadonlySet<A11yImpact> = new Set([
  "serious",
  "critical",
]);

export function validateAllowlistEntries(
  entries: readonly A11yAllowlistEntry[],
): string[] {
  const errors: string[] = [];
  for (const entry of entries) {
    if (!entry.ruleId.trim()) {
      errors.push("Allowlist entry missing ruleId.");
    }
    if (!entry.routePattern.trim()) {
      errors.push(`Allowlist entry ${entry.ruleId} missing routePattern.`);
    }
    if (!entry.rationale || entry.rationale.trim().length < 10) {
      errors.push(
        `Allowlist entry ${entry.ruleId} requires a descriptive comment rationale (>= 10 chars).`,
      );
    }
  }
  return errors;
}

export function isViolationAllowlisted(
  violation: A11yViolation,
  allowlist: readonly A11yAllowlistEntry[] = A11Y_ALLOWLIST,
): boolean {
  return allowlist.some(
    (entry) =>
      entry.ruleId === violation.id &&
      (entry.routePattern === "*" || entry.routePattern === violation.route),
  );
}

export function evaluateA11yAudit(
  violations: readonly A11yViolation[],
  allowlist: readonly A11yAllowlistEntry[] = A11Y_ALLOWLIST,
): {
  passed: boolean;
  blockingViolations: A11yViolation[];
  ignoredCount: number;
  allowlistErrors: string[];
} {
  const allowlistErrors = validateAllowlistEntries(allowlist);
  const blockingViolations: A11yViolation[] = [];
  let ignoredCount = 0;

  for (const v of violations) {
    if (!FAILING_IMPACTS.has(v.impact)) {
      ignoredCount += 1;
      continue;
    }
    if (isViolationAllowlisted(v, allowlist)) {
      ignoredCount += 1;
      continue;
    }
    blockingViolations.push(v);
  }

  return {
    passed: allowlistErrors.length === 0 && blockingViolations.length === 0,
    blockingViolations,
    ignoredCount,
    allowlistErrors,
  };
}
