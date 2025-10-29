import { test, expect } from "@playwright/test";

test.describe("Landing page", () => {
  test("renders dashboard skeleton", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /asiaflex baskets/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /connect wallet/i })).toBeVisible();
  });
});
