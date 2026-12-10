import { expect, test } from "@playwright/test";
import {
  A11Y_ALLOWLIST,
  evaluateA11yAudit,
  validateAllowlistEntries,
  type A11yViolation,
} from "@/lib/a11y/audit-policy";

const KEY_ROUTES = ["/", "/treemap", "/methodology"] as const;

async function collectDomA11yViolations(
  page: import("@playwright/test").Page,
  route: string,
): Promise<A11yViolation[]> {
  return page.evaluate((currentRoute) => {
    const found: Array<{
      id: string;
      impact: "critical" | "serious";
      description: string;
      route: string;
      nodes: string[];
    }> = [];

    const missingAlt = Array.from(document.querySelectorAll("img"))
      .filter((img) => !img.hasAttribute("alt"))
      .map((el) => el.outerHTML.slice(0, 80));
    if (missingAlt.length > 0) {
      found.push({
        id: "image-alt",
        impact: "critical",
        description: "<img> elements must have an alt attribute",
        route: currentRoute,
        nodes: missingAlt,
      });
    }

    const unnamedButtons = Array.from(document.querySelectorAll("button"))
      .filter((btn) => {
        const text = btn.textContent?.trim();
        const aria = btn.getAttribute("aria-label")?.trim();
        const labelledby = btn.getAttribute("aria-labelledby")?.trim();
        const title = btn.getAttribute("title")?.trim();
        return !text && !aria && !labelledby && !title;
      })
      .map((el) => el.outerHTML.slice(0, 80));
    if (unnamedButtons.length > 0) {
      found.push({
        id: "button-name",
        impact: "critical",
        description: "Buttons must have discernible text or aria-label",
        route: currentRoute,
        nodes: unnamedButtons,
      });
    }

    const landmarks = document.querySelectorAll("main, [role='main'], header, h1");
    if (landmarks.length === 0) {
      found.push({
        id: "landmark-one-main",
        impact: "serious",
        description: "Page must expose a main landmark or heading structure",
        route: currentRoute,
        nodes: ["body"],
      });
    }

    return found;
  }, route);
}

test.describe("Accessibility audit across key routes (#601)", () => {
  test("allowlist entries carry valid rationales", () => {
    expect(validateAllowlistEntries(A11Y_ALLOWLIST)).toEqual([]);
  });

  for (const route of KEY_ROUTES) {
    test(`zero blocking serious/critical a11y violations on ${route}`, async ({
      page,
    }) => {
      await page.goto(route);
      await page.waitForLoadState("networkidle");

      const violations = await collectDomA11yViolations(page, route);
      const evaluation = evaluateA11yAudit(violations, A11Y_ALLOWLIST);
      expect(evaluation.allowlistErrors).toEqual([]);
      expect(evaluation.blockingViolations).toEqual([]);
      expect(evaluation.passed).toBe(true);
    });
  }
});
