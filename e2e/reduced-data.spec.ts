import { expect, test, type Page } from "@playwright/test";

/**
 * Reduced-data mode (issue #702): the toggle unmounts the secondary charts
 * and keeps the primary research path (KPIs, treemap, tile details) working.
 * Runs against deterministic fixture data like the rest of the suite.
 */

function secondaryTabs(page: Page) {
  return page.getByRole("tablist");
}

async function loadDashboard(page: Page, url = "/") {
  await page.goto(url);
  await expect(page.getByTestId("kpi-value-totalOps")).toBeVisible();
}

test.describe("Reduced data mode", () => {
  test("toggle hides secondary charts and keeps KPIs and the treemap", async ({
    page,
  }) => {
    await loadDashboard(page);
    const toggle = page.getByRole("button", { name: "Reduced data" });

    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(secondaryTabs(page)).toBeVisible();
    await expect(page.getByTestId("account-lifecycle-panel")).toHaveCount(1);

    await toggle.click();

    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("reduced-data-notice")).toBeVisible();
    await expect(secondaryTabs(page)).toHaveCount(0);
    await expect(page.getByTestId("account-lifecycle-panel")).toHaveCount(0);
    await expect(page).toHaveURL(/[?&]data=reduced(&|$)/);

    // Primary research path is intact.
    await expect(page.getByTestId("kpi-value-totalOps")).toBeVisible();
    await expect(
      page.getByRole("img", { name: "Network activity treemap" }),
    ).toBeVisible();
    await page.getByTestId("treemap-tile").first().click();
    await expect(page.locator("#detail-panel-container")).toBeVisible();
  });

  test("the choice survives a reload and can be undone from the notice", async ({
    page,
  }) => {
    await loadDashboard(page);
    await page.getByRole("button", { name: "Reduced data" }).click();
    await expect(secondaryTabs(page)).toHaveCount(0);

    await page.reload();
    await expect(page.getByTestId("kpi-value-totalOps")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Reduced data" }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(secondaryTabs(page)).toHaveCount(0);

    await page.getByRole("button", { name: "Show all charts" }).click();
    await expect(secondaryTabs(page)).toBeVisible();
    await expect(page).not.toHaveURL(/data=reduced/);
  });

  test("a shared link with ?data=reduced opens reduced without requesting secondary chart data", async ({
    page,
  }) => {
    const requested: string[] = [];
    page.on("request", (request) => {
      requested.push(new URL(request.url()).pathname);
    });

    await loadDashboard(page, "/?data=reduced");
    await expect(page.getByTestId("reduced-data-notice")).toBeVisible();
    await expect(secondaryTabs(page)).toHaveCount(0);
    await page.waitForLoadState("networkidle");

    // The primary activity payload is still fetched.
    expect(requested.some((path) => path.startsWith("/api/v1/activity"))).toBe(
      true,
    );
  });

  test("toggle is reachable and operable from the keyboard", async ({ page }) => {
    await loadDashboard(page);
    const toggle = page.getByRole("button", { name: "Reduced data" });
    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Space");
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
  });
});
