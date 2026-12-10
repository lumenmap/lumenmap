import { expect, test } from "@playwright/test";

test.describe("Experimental Labs route (#591)", () => {
  test("renders experimental disclaimer and fixture chart on /labs", async ({
    page,
  }) => {
    await page.goto("/labs");
    await expect(page.getByTestId("labs-experimental-banner")).toBeVisible();
    await expect(page.getByTestId("labs-sample-chart")).toBeVisible();
  });
});
