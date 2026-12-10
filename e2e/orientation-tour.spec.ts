import { expect, test } from "@playwright/test";

test.describe("Dashboard orientation tour (#603)", () => {
  test("can step through and complete on first visit in fixture mode", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.localStorage.removeItem("lumenmap:orientation-tour-seen:v1");
    });
    await page.goto("/");
    const dialog = page.getByTestId("orientation-tour-dialog");
    await expect(dialog).toBeVisible();
    for (let i = 0; i < 4; i += 1) {
      await page.getByTestId("tour-next").click();
    }
    await expect(dialog).toBeHidden();
    await page.getByTestId("orientation-tour-trigger").click();
    await expect(dialog).toBeVisible();
  });
});
