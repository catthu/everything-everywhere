import { test, expect } from "@playwright/test";
import { canvasHasContent } from "./helpers";

test.describe("timeline & views", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForTimeout(800); // let the canvas paint
  });

  test("renders the timeline canvas with content", async ({ page }) => {
    await expect(page.locator("canvas").first()).toBeVisible();
    expect(await canvasHasContent(page)).toBe(true);
  });

  test("opens on Year 1500 with the around-the-world slice", async ({ page }) => {
    await expect(page.getByText("Around the world", { exact: true })).toBeVisible();
    await expect(page.locator("aside").getByText("1,500 CE").first()).toBeVisible();
    // a well-known 1500-ish event should be listed in the slice
    await expect(page.getByRole("button", { name: /Columbus Reaches America/ })).toBeVisible();
  });

  test("preset navigation changes the view", async ({ page }) => {
    const footer = page.locator("footer");
    const before = await footer.textContent();
    await page.getByRole("button", { name: "Big Bang" }).click();
    await page.waitForTimeout(500);
    const after = await footer.textContent();
    expect(after).not.toBe(before);
  });

  test("toggles between timeline and map", async ({ page }) => {
    // the "← Back to timeline" control exists only in map view
    await expect(page.getByRole("button", { name: "← Back to timeline" })).toHaveCount(0);
    await page.getByRole("button", { name: "🗺 Map" }).click();
    await page.waitForTimeout(500);
    await expect(page.getByRole("button", { name: "← Back to timeline" })).toBeVisible();
    // switch back
    await page.getByRole("button", { name: "⏱ Timeline" }).click();
    await expect(page.getByRole("button", { name: "← Back to timeline" })).toHaveCount(0);
  });

  test("filters events by category", async ({ page }) => {
    // hide all, then the slice should report an empty state
    await page.getByRole("button", { name: "Hide all" }).click();
    await page.waitForTimeout(300);
    await expect(page.getByText(/nothing recorded/i)).toBeVisible();
  });

  test("selecting a multi-region event draws its region ribbon without errors", async ({ page, request }) => {
    // WWII spans several lanes; deep-link it selected so the ribbon pass runs
    const { events } = await (await request.get("/api/events")).json();
    const ww2 = events.find((e: { title: string }) => e.title === "World War II");
    expect(ww2.regions.length).toBeGreaterThan(2);

    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    // beforeEach already loaded "/" — a hash-only goto won't remount, so reload
    // to make the one-time URL hydration pick the state up
    await page.goto(`/#sel=${ww2.id}&t0=8.1&t1=8.4&c=1941`);
    await page.reload();
    await page.waitForTimeout(900);

    expect(await canvasHasContent(page)).toBe(true);
    expect(errors).toEqual([]);
    // the detail panel confirms the multi-region data made it through
    await expect(page.getByText("Spanned")).toBeVisible();
    await expect(page.getByText("East Asia")).toBeVisible();
  });

  test("seeded events are enriched with a Wikipedia image", async ({ page }) => {
    // Columbus is in the year-1500 slice and carries a baked-in enrichment image
    await page.getByRole("button", { name: /Columbus Reaches America/ }).click();
    const img = page.locator('img[src*="wikimedia.org"]').first();
    await expect(img).toBeVisible();
  });

  test("dragging the timeline selects a time range for the sidebar", async ({ page }) => {
    const canvas = page.locator("canvas").first();
    const box = (await canvas.boundingBox())!;
    const y = box.y + box.height * 0.4; // inside the lane area
    // plain drag across a stretch of the timeline sweeps out a range
    await page.mouse.move(box.x + box.width * 0.42, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.55, y, { steps: 6 });
    await page.mouse.move(box.x + box.width * 0.74, y, { steps: 10 });
    await page.mouse.up();

    // the slice switches to range mode: a clearable range header appears
    await expect(page.getByRole("button", { name: /clear range/i })).toBeVisible();
    // header shows a span (two years joined by an en dash), not a single moment
    await expect(page.locator("aside").getByText(/\d.*–.*\d/).first()).toBeVisible();

    // a floating ⤢ pill sits over the range on the timeline itself
    const floatingZoom = page.getByRole("button", { name: "Zoom to selected range" });
    await expect(floatingZoom).toBeVisible();
    // the sidebar has its own zoom control too
    await expect(page.getByRole("button", { name: /zoom to range/i })).toBeVisible();

    // clicking the floating pill flies the viewport (footer center changes, range stays)
    const centerBefore = await page.locator("footer").textContent();
    await floatingZoom.click();
    await page.waitForTimeout(800); // fly-to animation
    expect(await page.locator("footer").textContent()).not.toBe(centerBefore);
    await expect(page.getByRole("button", { name: /clear range/i })).toBeVisible();

    // clearing the range returns to the single-moment view
    await page.getByRole("button", { name: /clear range/i }).click();
    await expect(page.getByRole("button", { name: /clear range/i })).toHaveCount(0);
  });
});
