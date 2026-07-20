import { test, expect } from "@playwright/test";
import { MARKER, cleanupMarkers, eventCount, connectionCount, adminApi, grantAdmin } from "./helpers";

test.afterEach(async ({ request }) => cleanupMarkers(request));

test("import events from a CSV file", async ({ page, request }) => {
  const start = await eventCount(request);
  await grantAdmin(page);
  await page.goto("/");
  await page.getByRole("button", { name: /CSV/ }).click();

  const csv = `title,description,yearStart,yearEnd,lane,category,lat,lng,importance
${MARKER}Hastings,Normans invade,1066,,europe,war,50.9,0.5,3
${MARKER}Alexandria,Great Library,-283,,africa,culture,31.2,29.9,4`;

  await page.locator('input[type=file]').setInputFiles({
    name: "events.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv),
  });

  await expect(page.getByText("2 ready")).toBeVisible();
  await page.getByRole("button", { name: /Import 2 events/ }).click();
  await page.waitForTimeout(600);
  expect(await eventCount(request)).toBe(start + 2);
});

test("import connections from a CSV file", async ({ page, request }) => {
  // two marker events for the connection to reference
  await request.post("/api/events", {
    headers: adminApi,
    data: { title: MARKER + "CsvA", yearStart: 1400, lane: "europe", category: "politics" },
  });
  await request.post("/api/events", {
    headers: adminApi,
    data: { title: MARKER + "CsvB", yearStart: 1500, lane: "europe", category: "politics" },
  });
  const start = await connectionCount(request);

  await grantAdmin(page);
  await page.goto("/");
  await page.getByRole("button", { name: /CSV/ }).click();
  await page.getByRole("button", { name: "Connections", exact: true }).click();

  const csv = `fromTitle,toTitle,kind,label
${MARKER}CsvA,${MARKER}CsvB,cause,it followed`;

  await page.locator('input[type=file]').setInputFiles({
    name: "connections.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv),
  });

  await expect(page.getByText("1 ready")).toBeVisible();
  await page.getByRole("button", { name: /Import 1 connection/ }).click();
  await page.waitForTimeout(600);
  expect(await connectionCount(request)).toBe(start + 1);
  // cleanupMarkers hard-deletes the two events, cascading away the connection
});

test("shows validation errors for bad rows", async ({ page }) => {
  await grantAdmin(page);
  await page.goto("/");
  await page.getByRole("button", { name: /CSV/ }).click();

  const csv = `title,yearStart,lane,category
${MARKER}Good,1000,europe,politics
${MARKER}Bad,1000,europe,NOTACATEGORY`;

  await page.locator('input[type=file]').setInputFiles({
    name: "mixed.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(csv),
  });

  await expect(page.getByText("1 ready")).toBeVisible();
  await expect(page.getByText("1 skipped")).toBeVisible();
  await expect(page.getByText(/unknown category/)).toBeVisible();
});
