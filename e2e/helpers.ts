import type { Page, APIRequestContext } from "@playwright/test";

// Shared admin password for tests — matches ADMIN_PASSWORD in .env.local / CI.
export const ADMIN_KEY = process.env.ADMIN_PASSWORD ?? "dev-admin";
export const adminApi = { "x-admin-key": ADMIN_KEY };

/** Seed the browser with the admin key BEFORE navigation → the UI shows admin tools. */
export async function grantAdmin(page: Page) {
  await page.addInitScript(
    ([k, v]) => window.localStorage.setItem(k, v),
    ["wh_admin_key", ADMIN_KEY] as [string, string],
  );
}

export const MARKER = "__e2e_";

/** Hard-delete every marker event, whether live or in the trash. */
export async function cleanupMarkers(request: APIRequestContext) {
  for (const path of ["/api/events", "/api/trash"]) {
    const { events } = await (await request.get(path, { headers: adminApi })).json();
    for (const e of (events ?? []) as { id: number; title: string }[]) {
      if (e.title.startsWith(MARKER)) {
        await request.delete(`/api/events/${e.id}?hard=true`, { headers: adminApi });
      }
    }
  }
}

export async function eventCount(request: APIRequestContext): Promise<number> {
  const { events } = await (await request.get("/api/events")).json();
  return events.length;
}

export async function connectionCount(request: APIRequestContext): Promise<number> {
  const { connections } = await (await request.get("/api/connections")).json();
  return connections.length;
}

/** True once the main timeline canvas has drawn non-blank pixels. */
export async function canvasHasContent(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const c = document.querySelector("canvas") as HTMLCanvasElement | null;
    if (!c) return false;
    const ctx = c.getContext("2d");
    if (!ctx) return false;
    const { data } = ctx.getImageData(0, 0, c.width, Math.min(c.height, 400));
    let nonBlank = 0;
    for (let i = 3; i < data.length; i += 40) if (data[i] > 0) nonBlank++;
    return nonBlank > 500;
  });
}
