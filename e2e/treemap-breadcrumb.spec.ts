import { expect, test, type Page } from "@playwright/test";
import { GROUP_LABELS } from "../lib/constants";

/**
 * Browser coverage for treemap breadcrumb jump-to-level (issue #564).
 *
 * The dashboard fixture tree drills at least three levels:
 * Network Activity → Soroban Contracts → transfer → contract tiles.
 * Invalid URL suffixes must restore the nearest valid ancestor.
 */

let externalRequests: string[];

function tile(page: Page, nodeName: string) {
  return page.locator(
    `[data-testid="treemap-tile"][data-node-name="${nodeName}"]`,
  );
}

function breadcrumbs(page: Page) {
  return page.getByTestId("treemap-breadcrumb");
}

/** `path` is URI-encoded per segment, then encoded again by URLSearchParams. */
function drillPathParam(page: Page) {
  const raw = new URL(page.url()).searchParams.get("path");
  return raw ? decodeURIComponent(raw) : raw;
}

async function drillThreeLevels(page: Page) {
  await tile(page, GROUP_LABELS.soroban).click();
  await expect(tile(page, "transfer")).toBeVisible();
  await tile(page, "transfer").click();
  await expect(breadcrumbs(page)).toHaveText([
    "Network Activity",
    GROUP_LABELS.soroban,
    "transfer",
  ]);
  await expect(tile(page, "Soroswap")).toBeVisible();
}

test.describe("Treemap breadcrumb jump-to-level (#564)", () => {
  test.beforeEach(async ({ context, page }) => {
    externalRequests = [];

    await context.route("**/*", async (route) => {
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

      externalRequests.push(url);
      await route.abort();
    });

    await page.goto("/");
    await expect(page.getByTestId("kpi-value-totalOps")).toBeVisible();
  });

  test.afterEach(() => {
    expect(
      externalRequests,
      "dashboard attempted external network requests",
    ).toEqual([]);
  });

  test("fixture drill covers at least three breadcrumb depths", async ({
    page,
  }) => {
    await drillThreeLevels(page);
    await expect(breadcrumbs(page)).toHaveCount(3);
  });

  test("clicking an intermediate crumb jumps to that depth and syncs the URL", async ({
    page,
  }) => {
    await drillThreeLevels(page);

    await breadcrumbs(page).nth(1).click();
    await expect(breadcrumbs(page)).toHaveText([
      "Network Activity",
      GROUP_LABELS.soroban,
    ]);
    await expect(tile(page, "transfer")).toBeVisible();
    await expect(tile(page, "Soroswap")).toHaveCount(0);

    await expect.poll(() => drillPathParam(page)).toBe(GROUP_LABELS.soroban);
  });

  test("clicking the root crumb resets to the top level and clears path", async ({
    page,
  }) => {
    await drillThreeLevels(page);

    await breadcrumbs(page).nth(0).click();
    await expect(breadcrumbs(page)).toHaveText(["Network Activity"]);
    await expect(tile(page, GROUP_LABELS.payments)).toBeVisible();

    await expect.poll(() => drillPathParam(page)).toBeNull();
  });

  test("keyboard activation jumps to the focused breadcrumb", async ({
    page,
  }) => {
    await drillThreeLevels(page);

    const categoryCrumb = breadcrumbs(page).nth(1);
    await categoryCrumb.focus();
    await expect(categoryCrumb).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(breadcrumbs(page)).toHaveText([
      "Network Activity",
      GROUP_LABELS.soroban,
    ]);
    await expect(tile(page, "transfer")).toBeVisible();
  });

  test("announces the jumped level to assistive technology", async ({
    page,
  }) => {
    await drillThreeLevels(page);
    await breadcrumbs(page).nth(1).click();

    await expect(page.getByRole("status").filter({ hasText: /via breadcrumbs/ })).toHaveText(
      /Navigated to Soroban Contracts via breadcrumbs/,
    );
  });

  test("invalid drill paths soft-fail to the nearest valid ancestor", async ({
    page,
  }) => {
    await page.goto(
      "/?path=Soroban%20Contracts/transfer/not-a-real-contract/also-missing",
    );
    await expect(page.getByTestId("kpi-value-totalOps")).toBeVisible();

    await expect(breadcrumbs(page)).toHaveText([
      "Network Activity",
      GROUP_LABELS.soroban,
      "transfer",
    ]);
    await expect(tile(page, "Soroswap")).toBeVisible();

    await expect
      .poll(() => drillPathParam(page))
      .toBe(`${GROUP_LABELS.soroban}/transfer`);
  });
});
