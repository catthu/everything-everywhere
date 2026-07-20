import { test, expect } from "@playwright/test";
import { canvasHasContent } from "./helpers";

test.describe("search", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForTimeout(700);
  });

  test("matches by name, widens to descriptions, clears with Escape", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const box = page.getByLabel("Search events");

    // name-only search finds the Rome events and shows a count
    await box.fill("rome");
    const count = page.getByTitle("Matching events");
    await expect(count).toBeVisible();
    const nameOnly = Number(await count.textContent());
    expect(nameOnly).toBeGreaterThan(0);

    // widening to name+description can only grow the count
    await page.getByRole("button", { name: "name", exact: true }).click();
    await expect(page.getByRole("button", { name: "name+desc" })).toBeVisible();
    const both = Number(await count.textContent());
    expect(both).toBeGreaterThanOrEqual(nameOnly);

    // the canvas keeps painting (dimmed view) with no errors
    expect(await canvasHasContent(page)).toBe(true);
    expect(errors).toEqual([]);

    // Escape clears the search entirely
    await box.press("Escape");
    await expect(box).toHaveValue("");
    await expect(count).toHaveCount(0);
  });

  test("a nonsense query reports zero matches", async ({ page }) => {
    await page.getByLabel("Search events").fill("zzzz-no-such-event");
    await expect(page.getByTitle("Matching events")).toHaveText("0");
  });

  test("semantic search finds related events beyond substrings", async ({ page, request }) => {
    // needs the baked model (npm run seed:embed); skip gracefully where absent
    const probe = await request.get("/api/search?q=probe");
    test.skip(probe.status() === 503, "embedding model not baked in this environment");

    // the API understands concepts, not just substrings
    const res = await request.get("/api/search?q=naval%20battle");
    expect(res.ok()).toBe(true);
    const { matches } = await res.json();
    expect(matches.map((m: { title: string }) => m.title)).toContain("Battle of Salamis");

    // in the UI, "rome" grows beyond its substring matches once semantics land
    await page.getByLabel("Search events").fill("rome");
    const count = page.getByTitle(/matching events/i);
    await expect.poll(async () => Number(await count.textContent()), { timeout: 15000 })
      .toBeGreaterThan(8);
  });

  test("search dims the map pins too, without errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.getByLabel("Search events").fill("rome");
    await page.getByRole("button", { name: "🗺 Map" }).click();
    await page.waitForTimeout(800);
    expect(await canvasHasContent(page)).toBe(true);
    expect(errors).toEqual([]);
  });
});
