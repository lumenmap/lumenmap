import { expect, test } from "@playwright/test";

test("keyboard contrast preference changes tiles and swatches across reload", async ({ page }) => {
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "High contrast" });
  const tile = page.locator(".tile-rect").first();
  const swatch = page.locator('button[aria-label*="category filter"] rect').first();
  await expect(tile).toBeVisible({ timeout: 20000 });
  const original = await tile.getAttribute("fill");
  await toggle.focus();
  await page.keyboard.press("Space");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(tile).not.toHaveAttribute("fill", original!);
  await expect(swatch).toHaveAttribute("stroke", "#dae4ff");
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(tile).toHaveAttribute("stroke", "#dae4ff");
  await toggle.click();
  await expect(tile).toHaveAttribute("fill", original!);
});
