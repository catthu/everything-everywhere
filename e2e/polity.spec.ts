import { test, expect } from "@playwright/test";
import { MARKER, cleanupMarkers, canvasHasContent, adminApi, grantAdmin } from "./helpers";

test.afterEach(async ({ request }) => cleanupMarkers(request));

test("detail panel shows an event's polity and lifespan", async ({ page, request }) => {
  // pick a real polity active at 1500 (Ming Dynasty, East Asia)
  const { polities } = await (await request.get("/api/polities")).json();
  const ming = polities.find((p: { name: string }) => p.name === "Ming Dynasty");
  expect(ming).toBeTruthy();

  await request.post("/api/events", {
    headers: adminApi,
    data: {
      title: MARKER + "MingEvent",
      yearStart: 1500,
      lane: "eastasia",
      category: "politics",
      polityId: ming.id,
    },
  });

  await grantAdmin(page);
  await page.goto("/");
  await page.getByRole("button", { name: new RegExp(MARKER + "MingEvent") }).click();
  // the polity chip in the detail panel
  await expect(page.getByText("Ming Dynasty")).toBeVisible();
  await expect(page.getByText(/1,368 CE–1,644 CE/)).toBeVisible();
});

test("add-event form offers a polity picker for the chosen region", async ({ page }) => {
  await grantAdmin(page);
  await page.goto("/");
  await page.getByRole("button", { name: "+ Add event" }).click();

  // first select in the form is the lane; choosing East Asia reveals its polities
  const selects = page.locator("form select");
  await selects.first().selectOption("eastasia");

  // the polity <select> now offers East Asian polities (lifespan-range options)
  await expect(page.getByRole("option", { name: /Ming Dynasty \(.*–/ })).toBeAttached();
  await expect(page.getByRole("option", { name: /Qing Dynasty \(.*–/ })).toBeAttached();
});

test("expanding a lane repaints without error", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await grantAdmin(page);
  await page.goto("/");
  await page.waitForTimeout(600);

  const canvas = page.locator("canvas").first();
  const box = (await canvas.boundingBox())!;
  // click in the label gutter (x < 132) on a lane row to toggle expansion
  await page.mouse.click(box.x + 40, box.y + 260);
  await page.waitForTimeout(500);

  expect(await canvasHasContent(page)).toBe(true);
  expect(errors).toEqual([]);
});
