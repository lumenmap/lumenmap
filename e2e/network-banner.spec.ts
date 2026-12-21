import { expect, test } from "@playwright/test";

test.describe("multi-network banner and deep-link guard", () => {
  test("testnet deep link shows a persistent non-color-only banner", async ({
    page,
  }) => {
    await page.goto("/?network=testnet");

    const slot = page.getByTestId("network-banner-slot");
    await expect(slot).toBeVisible();
    const testnetHeight = (await slot.boundingBox())?.height ?? 0;
    expect(testnetHeight).toBeGreaterThan(40);

    const banner = page.getByTestId("network-banner");
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("Testnet");
    await expect(banner).toContainText("not mainnet");
    await expect(page.getByTestId("fixture-testnet-pack-label")).toContainText(
      "Fixture testnet pack",
    );
  });

  test("invalid network param falls back to mainnet with a toast", async ({
    page,
  }) => {
    await page.goto("/?network=futurenet");

    await expect(page.getByTestId("network-notice-toast")).toContainText(
      "Showing mainnet",
    );
    await expect(page.getByTestId("network-banner")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Mainnet" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("mixed network params are refused", async ({ page }) => {
    await page.goto("/?network=mainnet&network=testnet");

    await expect(page.getByTestId("network-notice-toast")).toContainText(
      "mixed Stellar networks",
    );
    await expect(page.getByTestId("network-banner")).toHaveCount(0);
  });

  test("mainnet keeps the reserved banner slot without the warning", async ({
    page,
  }) => {
    await page.goto("/?network=testnet");
    const testnetSlot = page.getByTestId("network-banner-slot");
    await expect(page.getByTestId("network-banner")).toBeVisible();
    const testnetHeight = (await testnetSlot.boundingBox())?.height ?? 0;

    await page.goto("/");
    const slot = page.getByTestId("network-banner-slot");
    await expect(slot).toBeVisible();
    const mainnetHeight = (await slot.boundingBox())?.height ?? 0;
    expect(Math.abs(mainnetHeight - testnetHeight)).toBeLessThan(2);
    await expect(page.getByTestId("network-banner")).toHaveCount(0);
  });
});
