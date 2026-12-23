import { expect, test } from "@playwright/test";

test("skip link moves keyboard focus past dashboard controls", async ({ page }) => {
  await page.goto("/");
  const link = page.getByRole("link", { name: "Skip to main content" });
  const main = page.getByRole("main");
  await expect(main).toHaveCount(1);
  await expect(page.getByRole("banner")).toBeVisible();
  await expect(page.getByRole("contentinfo").getByRole("navigation")).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(link).toBeFocused();
  await expect(link).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(main).toBeFocused();
});
