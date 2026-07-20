import { test, expect } from "@playwright/test";

test("browse to /stories from the header and enter a story on the timeline", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(500);

  // header Stories control is now a link to the stories page
  await page.getByRole("link", { name: /Stories/ }).click();
  await expect(page).toHaveURL(/\/stories$/);
  await expect(page.getByRole("heading", { name: "Stories", exact: true })).toBeVisible();

  // deep-link back into the explorer with the story active (scoped to its card)
  const card = page
    .locator("div.group")
    .filter({ has: page.getByRole("link", { name: "The Age of Exploration" }) });
  await card.getByRole("link", { name: "⏱ Open on timeline" }).click();
  await page.waitForTimeout(800);

  // story bar (stepper) and the sidebar story panel appear
  await expect(page.getByRole("button", { name: "Next event" })).toBeVisible();
  await expect(page.getByText("Read the full story ↗")).toBeVisible();

  // stepping selects the next event (its detail replaces the story panel)
  await page.getByRole("button", { name: "Next event" }).click();
  await expect(page.getByRole("button", { name: /Exit story/ }).first()).toBeVisible();
});

test("an event lists the stories it is part of", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(500);
  // Columbus is in the Age of Exploration story and is in the 1500 slice
  await page.getByRole("button", { name: /Columbus Reaches America/ }).click();
  await expect(page.getByText("Part of")).toBeVisible();
  await expect(page.getByRole("button", { name: /Age of Exploration/ })).toBeVisible();
});

test("the /stories pages list stories and render a story", async ({ page }) => {
  await page.goto("/stories");
  await expect(page.getByRole("heading", { name: "Stories", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "The Age of Exploration" }).click();
  await expect(page).toHaveURL(/\/stories\/\d+/); // wait for navigation before asserting
  await expect(page.getByRole("heading", { name: "The Age of Exploration" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Open on timeline/ })).toBeVisible();
  // ordered event appears
  await expect(page.getByRole("heading", { name: /Columbus Reaches America/ })).toBeVisible();
});
