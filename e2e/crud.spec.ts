import { test, expect } from "@playwright/test";
import { MARKER, cleanupMarkers, eventCount, adminApi, grantAdmin } from "./helpers";

test.afterEach(async ({ request }) => cleanupMarkers(request));

test("add an event, edit it, then delete with undo", async ({ page, request }) => {
  const start = await eventCount(request);
  await grantAdmin(page);
  await page.goto("/");
  await page.waitForTimeout(500);

  // ── add ──
  await page.getByRole("button", { name: "+ Add event" }).click();
  await page.getByPlaceholder("e.g. Founding of Rome").fill(MARKER + "Alpha");
  await page.getByRole("button", { name: "Add event", exact: true }).click();
  await expect(page.getByRole("heading", { name: MARKER + "Alpha" })).toBeVisible();
  expect(await eventCount(request)).toBe(start + 1);

  // ── edit ──
  await page.getByRole("button", { name: /Edit/ }).click();
  await page.getByPlaceholder("e.g. Founding of Rome").fill(MARKER + "Beta");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { name: MARKER + "Beta" })).toBeVisible();

  // ── delete + undo ──
  await page.getByRole("button", { name: /Delete/ }).click();
  await expect(page.getByText(/Deleted .*Beta/)).toBeVisible();
  expect(await eventCount(request)).toBe(start); // gone from the live set
  await page.getByRole("button", { name: "Undo" }).click();
  await page.waitForTimeout(400);
  expect(await eventCount(request)).toBe(start + 1); // restored
});

test("trash: restore a deleted event", async ({ page, request }) => {
  // create then soft-delete via the API, so it starts in the trash
  const created = await (
    await request.post("/api/events", {
      headers: adminApi,
      data: { title: MARKER + "Trashy", yearStart: 1500, lane: "europe", category: "politics" },
    })
  ).json();
  await request.delete(`/api/events/${created.event.id}`, { headers: adminApi });

  await grantAdmin(page);
  await page.goto("/");
  await page.getByRole("button", { name: /Trash/ }).click();
  await expect(page.getByText(MARKER + "Trashy")).toBeVisible();

  await page.getByRole("button", { name: "Restore" }).first().click();
  // drawer empties (a restore toast also mentions the title, so assert the drawer state)
  await expect(page.getByText("Trash is empty.")).toBeVisible();

  // confirm it is live again
  const live = await (await request.get("/api/events")).json();
  expect(live.events.some((e: { title: string }) => e.title === MARKER + "Trashy")).toBe(true);
});

test("trash: delete forever", async ({ page, request }) => {
  const created = await (
    await request.post("/api/events", {
      headers: adminApi,
      data: { title: MARKER + "Doomed", yearStart: 1500, lane: "europe", category: "politics" },
    })
  ).json();
  await request.delete(`/api/events/${created.event.id}`, { headers: adminApi });

  await grantAdmin(page);
  await page.goto("/");
  await page.getByRole("button", { name: /Trash/ }).click();
  await expect(page.getByText(MARKER + "Doomed")).toBeVisible();
  await page.getByRole("button", { name: "Delete forever" }).first().click();
  await expect(page.getByText(MARKER + "Doomed")).toHaveCount(0);

  // confirm it is gone from the trash entirely
  const trash = await (await request.get("/api/trash", { headers: adminApi })).json();
  expect(trash.events.some((e: { title: string }) => e.title === MARKER + "Doomed")).toBe(false);
});
