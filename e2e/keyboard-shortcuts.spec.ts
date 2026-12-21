import { expect, test, type Page } from "@playwright/test";

/**
 * Fixture-mode coverage for the dashboard shortcut cheat sheet.
 *
 * The suite runs with `LUMENMAP_DATA_SOURCE=fixture` (see playwright.config.ts),
 * so the overlay can be opened and closed without live Hubble credentials.
 */

async function isolateNetwork(page: Page) {
  await page.route("**/*", async (route) => {
    const url = route.request().url();
    const isLocal =
      /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?(\/|$)/.test(url) ||
      url.startsWith("data:") ||
      url.startsWith("blob:") ||
      url.startsWith("about:");
    if (isLocal) {
      await route.continue();
      return;
    }
    await route.abort();
  });
}

test.describe("keyboard shortcut cheat sheet", () => {
  test.beforeEach(async ({ page }) => {
    await isolateNetwork(page);
    await page.goto("/");
    await expect(page.getByTestId("kpi-value-totalOps")).toBeVisible();
  });

  test("fixture overlay opens with ? and closes with Escape", async ({
    page,
  }) => {
    await page.keyboard.press("?");
    const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute("aria-modal", "true");
    await expect(dialog.getByTestId("shortcut-cheat-sheet-list")).toBeVisible();
    await expect(dialog.getByText("Previous period")).toBeVisible();
    await expect(dialog.getByText("Focus the search box")).toBeVisible();
    await expect(
      dialog.getByText("Export the current view as CSV"),
    ).toBeVisible();
    await expect(
      dialog.getByText("Close the panel and return focus to the tile"),
    ).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("header button opens the overlay and Close dismisses it", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Keyboard shortcuts" }).click();
    const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toBeHidden();
  });

  test("mobile shows a read-only shortcut list without hover", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await page.getByRole("button", { name: "Keyboard shortcuts" }).click();
    const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" });
    await expect(dialog).toBeVisible();
    const list = dialog.getByTestId("shortcut-cheat-sheet-list");
    await expect(list).toBeVisible();
    await expect(list.getByText("Previous period")).toBeVisible();
    await expect(list.getByText("Export the current view as CSV")).toBeVisible();
    await expect(
      dialog.getByText("Read-only list of dashboard shortcuts"),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });
});
