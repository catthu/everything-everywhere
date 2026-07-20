import { test, expect, type APIRequestContext } from "@playwright/test";
import { MARKER, cleanupMarkers, adminApi, grantAdmin, ADMIN_KEY } from "./helpers";

// The visitor → suggestion → password-gated review → approval loop.

async function cleanupSuggestions(request: APIRequestContext) {
  for (const status of ["pending", "approved", "rejected"]) {
    const res = await request.get(`/api/suggestions?status=${status}`, { headers: adminApi });
    if (!res.ok()) continue;
    const { suggestions } = await res.json();
    for (const s of suggestions as { id: number; payload: { title: string } }[]) {
      if (s.payload.title.startsWith(MARKER) && status === "pending") {
        await request.post(`/api/suggestions/${s.id}`, {
          headers: adminApi,
          data: { action: "reject" },
        });
      }
    }
  }
}

test.afterEach(async ({ request }) => {
  await cleanupSuggestions(request);
  await cleanupMarkers(request);
});

test("visitors see Suggest (not Add) and their suggestion reaches the queue", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await page.waitForTimeout(500);

  // visitor header: suggest-only, no admin tools
  await expect(page.getByRole("button", { name: "💡 Suggest event" })).toBeVisible();
  await expect(page.getByRole("button", { name: "+ Add event" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "🗑 Trash" })).toHaveCount(0);

  // suggest an event through the form
  await page.getByRole("button", { name: "💡 Suggest event" }).click();
  await expect(page.getByRole("heading", { name: "Suggest an event" })).toBeVisible();
  await page.getByPlaceholder("e.g. Founding of Rome").fill(MARKER + "SuggestedEvent");
  await page.getByRole("button", { name: "Submit suggestion" }).click();
  await expect(page.getByText(/waiting for review/i)).toBeVisible();

  // it's in the queue — not on the timeline
  const queue = await (
    await request.get("/api/suggestions?status=pending", { headers: adminApi })
  ).json();
  expect(
    queue.suggestions.some(
      (s: { payload: { title: string } }) => s.payload.title === MARKER + "SuggestedEvent",
    ),
  ).toBe(true);
  const { events } = await (await request.get("/api/events")).json();
  expect(events.some((e: { title: string }) => e.title === MARKER + "SuggestedEvent")).toBe(false);
});

test("the review page unlocks with the password and approval publishes the event", async ({
  page,
  request,
}) => {
  // seed a pending suggestion
  await request.post("/api/suggestions", {
    data: {
      events: [
        { title: MARKER + "ToApprove", yearStart: 1600, lane: "europe", category: "politics" },
      ],
    },
  });

  await page.goto("/review");
  // wrong password bounces
  await page.getByPlaceholder("Admin password").fill("not-the-password");
  await page.getByRole("button", { name: "Unlock" }).click();
  await expect(page.getByText(/didn't work/i)).toBeVisible();

  // right password opens the queue
  await page.getByPlaceholder("Admin password").fill(ADMIN_KEY);
  await page.getByRole("button", { name: "Unlock" }).click();
  await expect(page.getByText(MARKER + "ToApprove")).toBeVisible();

  // approve → the event goes live
  await page.getByRole("button", { name: "✓ Approve" }).first().click();
  await expect(page.getByText(MARKER + "ToApprove")).toHaveCount(0);
  const { events } = await (await request.get("/api/events")).json();
  expect(events.some((e: { title: string }) => e.title === MARKER + "ToApprove")).toBe(true);
});

test("an admin-unlocked browser gets the full toolset", async ({ page }) => {
  await grantAdmin(page);
  await page.goto("/");
  await expect(page.getByRole("button", { name: "+ Add event" })).toBeVisible();
  await expect(page.getByRole("button", { name: "🗑 Trash" })).toBeVisible();
  await expect(page.getByRole("link", { name: "✓ Review" })).toBeVisible();
  await expect(page.getByRole("button", { name: "💡 Suggest event" })).toHaveCount(0);
});
