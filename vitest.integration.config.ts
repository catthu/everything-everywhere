import { defineConfig } from "vitest/config";

// Integration tests: hit the local Postgres and the API route handlers.
// Env is loaded (from .env.local) before the db pool module is imported.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["src/**/*.int.test.ts"],
    setupFiles: ["src/test/setup-env.ts"],
    fileParallelism: false, // share one DB; avoid cross-file races
  },
});
