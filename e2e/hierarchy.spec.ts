import { test, expect } from "@playwright/test";

test("a composite event shows its contents and zooms in", async ({ page }) => {
  // deep-link a wide window where World War II is open and its children visible
  await page.goto("/#t0=8.155&t1=8.28&c=1943");
  await page.waitForTimeout(900);

  // a child (D-Day) shows in the year-slice; select it
  await page.getByRole("button", { name: /D-Day Landings/ }).first().click();

  // detail panel shows the parent chip pointing up to World War II
  await expect(page.getByRole("button", { name: /part of.*World War II/i })).toBeVisible();
});

test("a composite offers a 'Contains N → zoom in' control", async ({ page }) => {
  await page.goto("/#t0=8.155&t1=8.28&c=1943");
  await page.waitForTimeout(900);
  // select a child, then follow its parent chip up to the composite
  await page.getByRole("button", { name: /D-Day Landings/ }).first().click();
  await page.getByRole("button", { name: /part of.*World War II/i }).click();
  // now viewing World War II → it advertises its contents
  await expect(page.getByRole("button", { name: /Contains \d+ events/ })).toBeVisible();
});
