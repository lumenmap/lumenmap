import { expect, test } from "@playwright/test";

test.describe("Compare-periods URL mode (#605)", () => {
  test("restores dual-period primary vs prev baseline from shared URL", async ({
    page,
  }) => {
    await page.goto("/?period=7d&baseline=prev");
    const panel = page.getByTestId("period-comparison-panel");
    await expect(panel).toBeVisible();
    await expect(panel).toContainText("Primary: 7 Days");
    await expect(panel).toContainText("Baseline: Previous 7 Days");
  });
});
