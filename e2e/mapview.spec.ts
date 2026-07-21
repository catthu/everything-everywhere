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

  // map + scroller are two separate canvases; the window label reflects the focus
  await expect(page.locator("canvas")).toHaveCount(2);
  await expect(page.getByText(/Around the world · .* – .* CE/i).first()).toBeVisible();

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

test("the map zooms into regions and resets, without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/#v=map");
  await page.reload();
  await page.waitForTimeout(1000);

  const map = page.locator("canvas").first();
  const box = (await map.boundingBox())!;
  // grab a sample of the (unzoomed) basemap pixels
  const sample = async () =>
    page.evaluate(() => {
      const c = document.querySelector("canvas") as HTMLCanvasElement;
      const ctx = c.getContext("2d")!;
      const { data } = ctx.getImageData(0, 0, c.width, c.height);
      let sum = 0;
      for (let i = 3; i < data.length; i += 400) sum += data[i];
      return sum;
    });
  const before = await sample();

  // wheel-zoom into the middle of the map
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.4);
  for (let i = 0; i < 6; i++) {
    await page.mouse.wheel(0, -240);
    await page.waitForTimeout(50);
  }
  await page.waitForTimeout(400);
  const after = await sample();
  expect(after).not.toBe(before); // the view changed (zoomed)

  // the zoom controls exist; reset returns to the base view
  await expect(page.getByRole("button", { name: "Zoom in" })).toBeVisible();
  await page.getByRole("button", { name: "Reset map view" }).click();
  await page.waitForTimeout(400);
  expect(errors).toEqual([]);
});

test("dragging the map time-strip scrubs the playhead and moves the year-slice", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "🗺 Map" }).click();
  await page.waitForTimeout(500);

  const label = page.getByText(/Around the world · .* – .* CE/i).first();
  const before = await label.textContent();

  // the thin time-strip is the second canvas (map is the first); a drag scrubs
  const strip = page.locator("canvas").last();
  const box = (await strip.boundingBox())!;
  const y = box.y + box.height * 0.4;
  await page.mouse.move(box.x + box.width * 0.4, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.55, y, { steps: 6 });
  await page.mouse.move(box.x + box.width * 0.72, y, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(300);

  // scrubbing moves the focus window (label year range changes), no range mode
  await expect(page.getByRole("button", { name: /clear range/i })).toHaveCount(0);
  const after = await label.textContent();
  expect(after).not.toBe(before);
});

test("the map has a play button that animates through time", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.getByRole("button", { name: "🗺 Map" }).click();
  await page.waitForTimeout(500);

  const label = page.getByText(/Around the world · .* – .* CE/i).first();
  const before = await label.textContent();

  const play = page.getByRole("button", { name: /Play through time/i });
  await expect(play).toBeVisible();
  await play.click();
  // it becomes a pause control while playing
  await expect(page.getByRole("button", { name: /Pause/i })).toBeVisible();
  await page.waitForTimeout(700);

  // the focus window advanced on its own
  const during = await label.textContent();
  expect(during).not.toBe(before);

  // pause stops it
  await page.getByRole("button", { name: /Pause/i }).click();
  await expect(page.getByRole("button", { name: /Play through time/i })).toBeVisible();
  expect(errors).toEqual([]);
});

test("the map has a playback speed slider and a prominent playhead year", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "🗺 Map" }).click();
  await page.waitForTimeout(500);

  // the speed slider sits next to the play button and defaults to 1×
  const slider = page.getByRole("slider", { name: /playback speed/i });
  await expect(slider).toBeVisible();
  await expect(page.getByText("1×")).toBeVisible();

  // bumping it up changes the displayed multiplier
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText("1.5×")).toBeVisible();

  // the big playhead year (a text-4xl mono span) appears only while playing
  const bigYear = page.locator("span.text-4xl");
  await expect(bigYear).toHaveCount(0);
  await page.getByRole("button", { name: /Play through time/i }).click();
  await expect(bigYear).toBeVisible();
  await page.getByRole("button", { name: /Pause/i }).click();
});

test("selecting an event stops autoplay", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "🗺 Map" }).click();
  await page.waitForTimeout(500);

  await page.getByRole("button", { name: /Play through time/i }).click();
  await expect(page.getByRole("button", { name: /Pause/i })).toBeVisible();

  // clicking an event to inspect it halts the sweep. Target a centuries-long event
  // (1270–1974) that stays in the sidebar for the whole sweep — short-lived rows can
  // detach mid-click as the moving window re-renders the list.
  await page.getByRole("button", { name: /Ethiopian Solomonic Dynasty/ }).first().click();
  await expect(page.getByRole("button", { name: /Pause/i })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Play through time/i })).toBeVisible();

  // leaving the map also stops a running sweep (no invisible background playback)
  await page.getByRole("button", { name: /Play through time/i }).click();
  await expect(page.getByRole("button", { name: /Pause/i })).toBeVisible();
  await page.getByRole("button", { name: "← Back to timeline" }).click();
  await page.getByRole("button", { name: "🗺 Map" }).click();
  await expect(page.getByRole("button", { name: /Play through time/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Pause/i })).toHaveCount(0);
});
