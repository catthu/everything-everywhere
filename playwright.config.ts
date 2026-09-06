import { defineConfig, devices } from "@playwright/test";

// End-to-end tests drive the real app in a browser — the canvas timeline, the map,
// and the full CRUD/CSV/permalink flows that unit and component tests can't cover.
// Requires the local Postgres DB (same as `npm run dev`).
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false, // tests share one DB; run serially to avoid interference
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  timeout: 30_000,
  use: {
    baseURL: "http://localhost:3800",
    trace: "on-first-retry",
    viewport: { width: 1440, height: 900 },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3800",
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    env: {
      ...process.env,
      // the paper feature is key-gated; a placeholder key enables it in e2e —
      // generation then falls back to template mode (the fake key can't write)
      ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY || "e2e-placeholder",
    } as Record<string, string>,
  },
});
