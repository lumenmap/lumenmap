import { expect, test } from "@playwright/test";

test("glossary links resolve at mobile width", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/methodology");
  await page.locator('a[href="#glossary"]').click();
  const links = page.locator("#glossary dt a");
  await expect(links.first()).toBeVisible();
  const targets = await links.evaluateAll((anchors) => anchors.map((a) => {
    const href = a.getAttribute("href")!;
    return document.querySelectorAll(href).length === 1 ? href : "";
  }));
  expect(targets.length).toBeGreaterThanOrEqual(15);
  expect(targets).not.toContain("");
  expect(new Set(targets).size).toBe(targets.length);
  expect(await page.locator("#glossary").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});
