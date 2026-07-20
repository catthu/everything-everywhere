import { test, expect } from "@playwright/test";

test("permalink captures and restores the view", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(500);

  // change to map view and hide a category
  await page.getByRole("button", { name: "🗺 Map" }).click();
  await page.getByRole("button", { name: "War & Conflict" }).click();
  await page.waitForTimeout(600); // hash sync is debounced (~350ms)

  const hash = new URL(page.url()).hash;
  expect(hash).toContain("v=map");
  expect(hash).toContain("cats=");

  // reload the same URL — state should come back
  await page.reload();
  await page.waitForTimeout(600);

  // map view is restored → its "← Back to timeline" control is present
  await expect(page.getByRole("button", { name: "← Back to timeline" })).toBeVisible();
  // and the map toggle is the active one
  await expect(page.getByRole("button", { name: "🗺 Map" })).toHaveClass(/bg-white\/10/);
});

test("Share copies a permalink and toasts", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.getByRole("button", { name: /Share/ }).click();
  await expect(page.getByText(/Link copied/)).toBeVisible();
});
