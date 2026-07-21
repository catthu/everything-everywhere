import { test, expect } from "@playwright/test";

test("the paper landing offers editions and a date picker", async ({ page }) => {
  await page.goto("/paper");
  await expect(page.getByRole("heading", { name: /The World Street Journal/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Print it" })).toBeVisible();
  // preset editions exist
  await expect(page.getByText("The millennium edition")).toBeVisible();
});

test("visiting a fresh date prints an issue and caches it", async ({ page }) => {
  // an unlikely year so the test exercises generation (template mode in CI —
  // the placeholder key can't write, so the fallback composes the issue)
  const year = 1907;
  await page.goto(`/paper/${year}`);
  // either the presses run first or a cached issue renders immediately
  await expect(page.getByText(/What[’']s News|presses are running/i).first()).toBeVisible();
  // generation completes; the front page appears (typographic apostrophe!)
  await expect(page.getByText(/What[’']s News/).first()).toBeVisible({ timeout: 25000 });
  await expect(page.getByText("The World Street Journal.").first()).toBeVisible();

  // second visit is served from cache — front page immediately, no presses
  await page.goto(`/paper/${year}`);
  await expect(page.getByText(/What[’']s News/).first()).toBeVisible({ timeout: 5000 });
});

test("the explorer links to the paper for the current date", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(500);
  const link = page.getByRole("link", { name: /📰 Paper/ });
  await expect(link).toBeVisible();
  const href = await link.getAttribute("href");
  expect(href).toMatch(/^\/paper(\/-?\d+)?$/);
});
