import { test, expect } from "@playwright/test";

// Phone-sized runs of the explorer: layout budget, bottom sheet, touch gestures.
// (iPhone 13 geometry, but on Chromium — the suite's installed engine.)
test.use({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true });

/** Dispatch a synthetic touch-drag as pointer events (Playwright's touchscreen has no drag). */
async function touchDrag(
  page: import("@playwright/test").Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  await page.evaluate(([a, b]) => {
    const canvas = document.querySelector("canvas")!;
    const fire = (type: string, x: number, y: number) =>
      canvas.dispatchEvent(
        new PointerEvent(type, {
          pointerId: 1,
          pointerType: "touch",
          isPrimary: true,
          clientX: x,
          clientY: y,
          bubbles: true,
        }),
      );
    fire("pointerdown", a.x, a.y);
    const steps = 8;
    for (let i = 1; i <= steps; i++)
      fire("pointermove", a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps);
    fire("pointerup", b.x, b.y);
  }, [from, to] as const);
}

test.describe("mobile", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForTimeout(900);
  });

  test("layout: canvas gets real height and key controls stay reachable", async ({ page }) => {
    const canvas = page.locator("canvas").first();
    const box = (await canvas.boundingBox())!;
    expect(box.height).toBeGreaterThan(300); // was ~150px pre-redesign

    // surfaced on mobile now
    await expect(page.getByLabel("Search events")).toBeVisible();
    await expect(page.getByRole("button", { name: "Everything" })).toBeVisible();
    await expect(page.getByRole("button", { name: "🔗 Share" })).toBeVisible();
    await expect(page.getByRole("button", { name: "⤳ Threads" })).toBeVisible();
    // deliberately desktop-only
    await expect(page.getByRole("button", { name: "⇅ CSV" })).toBeHidden();
    await expect(page.getByRole("button", { name: "🗑 Trash" })).toBeHidden();

    // the filter pills sit in ONE swipeable row, not a 4-row wall
    const hideAll = page.getByRole("button", { name: /Hide all|Show all/ });
    const row = (await hideAll.boundingBox())!;
    expect(row.height).toBeLessThan(50);
  });

  test("bottom sheet peeks, expands, and collapses", async ({ page }) => {
    // collapsed: peek bar visible, list content hidden
    const expandBtn = page.getByRole("button", { name: "Expand panel" });
    await expect(expandBtn).toBeVisible();
    await expect(page.getByRole("button", { name: /Columbus Reaches America/ })).toBeHidden();

    // expand → the year-slice list appears
    await expandBtn.click();
    await expect(page.getByRole("button", { name: /Columbus Reaches America/ })).toBeVisible();

    // collapse again
    await page.getByRole("button", { name: "Collapse panel" }).click();
    await expect(page.getByRole("button", { name: /Columbus Reaches America/ })).toBeHidden();
  });

  test("one-finger drag pans (no accidental range select)", async ({ page }) => {
    const box = (await page.locator("canvas").first().boundingBox())!;
    const y = box.y + box.height * 0.5;
    await touchDrag(page, { x: box.x + 300, y }, { x: box.x + 120, y });
    await page.waitForTimeout(700); // permalink hash sync is debounced

    // panning moved the viewport → the hash records a custom window…
    expect(new URL(page.url()).hash).toContain("t0=");
    // …and did NOT sweep a range
    await expect(page.getByRole("button", { name: "Zoom to selected range" })).toHaveCount(0);
  });

  test("the ▭ Select chip arms a one-shot range brush", async ({ page }) => {
    await page.getByRole("button", { name: "Toggle range-select mode" }).click();
    const box = (await page.locator("canvas").first().boundingBox())!;
    const y = box.y + box.height * 0.5;
    await touchDrag(page, { x: box.x + 120, y }, { x: box.x + 300, y });

    // a range is selected: the floating ⤢ pill appears over the band
    await expect(page.getByRole("button", { name: "Zoom to selected range" })).toBeVisible();
    // and the chip auto-disarmed back to pan mode
    await expect(page.getByRole("button", { name: "Toggle range-select mode" })).toHaveText(/Select$/);
  });
});
