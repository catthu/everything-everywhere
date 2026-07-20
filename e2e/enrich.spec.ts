import { test, expect } from "@playwright/test";
import { MARKER, cleanupMarkers, adminApi, grantAdmin } from "./helpers";

test.afterEach(async ({ request }) => cleanupMarkers(request));

test("enrich fills an image from Wikipedia (mocked)", async ({ page, request }) => {
  // a throwaway event at 1500 (shows in the default year-slice), with no image
  await request.post("/api/events", {
    headers: adminApi,
    data: { title: MARKER + "Enrichable", yearStart: 1500, lane: "europe", category: "politics" },
  });

  const mockImg = "https://upload.wikimedia.org/mock-image.jpg";
  // intercept only the browser's call to our enrich endpoint (no real network)
  await page.route("**/api/enrich**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        title: MARKER + "Enrichable",
        extract: "A mocked summary.",
        imageUrl: mockImg,
        sourceUrl: "https://en.wikipedia.org/wiki/Mock",
      }),
    }),
  );

  await grantAdmin(page);
  await page.goto("/");
  // select it from the around-the-world slice, then enrich (exact button name
  // avoids matching the slice item, whose title contains "Enrich")
  await page.getByRole("button", { name: new RegExp(MARKER + "Enrichable") }).click();
  const enrichBtn = page.getByRole("button", { name: "✨ Enrich" });
  await expect(enrichBtn).toBeVisible();
  await enrichBtn.click();

  // the mocked image should now render in the detail panel
  await expect(page.locator(`img[src="${mockImg}"]`)).toBeVisible();
});
