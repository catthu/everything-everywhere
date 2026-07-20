import { test, expect } from "@playwright/test";
import { grantAdmin } from "./helpers";

test("selecting an event replaces the sidebar, and the trail returns to the year-slice", async ({ page }) => {
  await grantAdmin(page); // Edit/Delete are admin-only affordances now
  await page.goto("/");
  await page.waitForTimeout(600);

  // pick an event from the around-the-world slice
  await page.getByRole("button", { name: /Columbus Reaches America/ }).click();
  // the detail now occupies the sidebar (Edit/Delete are detail-only)
  await expect(page.getByRole("heading", { name: "Columbus Reaches America" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Edit/ })).toBeVisible();
  // a back trail is shown
  const trail = page.getByRole("button", { name: /around the world/i });
  await expect(trail).toBeVisible();

  // clicking it returns to the year-slice (detail's Edit button disappears)
  await trail.click();
  await expect(page.getByRole("button", { name: /^.?\s*Edit$/i })).toHaveCount(0);
});

test("map view has a back-to-timeline control and a year scroller", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "🗺 Map" }).click();
  await page.waitForTimeout(500);

  // the spatial back control
  const back = page.getByRole("button", { name: "← Back to timeline" });
  await expect(back).toBeVisible();

  // map + scroller are two separate canvases; the highlight label reflects the window
  await expect(page.locator("canvas")).toHaveCount(2);
  await expect(page.getByText(/Highlighting/i)).toBeVisible();

  // the map canvas must actually PAINT (its backing store sized + non-blank pixels) —
  // guards the StrictMode remount bug that left the map blank
  await page.waitForTimeout(500);
  const mapPainted = await page.evaluate(() => {
    const c = document.querySelector("canvas") as HTMLCanvasElement | null;
    const ctx = c?.getContext("2d");
    if (!c || !ctx || c.width < 100) return false;
    const { data } = ctx.getImageData(0, 0, c.width, c.height);
    let nonBlank = 0;
    for (let i = 3; i < data.length; i += 40) if (data[i] > 0) nonBlank++;
    return nonBlank > 500;
  });
  expect(mapPainted).toBe(true);

  // back control returns to the timeline (the back control itself disappears)
  await back.click();
  await expect(page.getByRole("button", { name: "← Back to timeline" })).toHaveCount(0);
});

test("dragging the map time-strip selects a range for the sidebar", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "🗺 Map" }).click();
  await page.waitForTimeout(500);

  // the thin time-strip is the second canvas (map is the first)
  const strip = page.locator("canvas").last();
  const box = (await strip.boundingBox())!;
  const y = box.y + box.height * 0.4;
  await page.mouse.move(box.x + box.width * 0.4, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.55, y, { steps: 6 });
  await page.mouse.move(box.x + box.width * 0.72, y, { steps: 10 });
  await page.mouse.up();

  // sidebar switches to range mode
  await expect(page.getByRole("button", { name: /clear range/i })).toBeVisible();
});
