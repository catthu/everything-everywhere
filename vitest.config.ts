import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// Two projects run under `npm test`:
//   • unit      — pure logic, node environment (*.test.ts)
//   • component — React components, jsdom environment (*.test.tsx)
// Integration tests (*.int.test.ts, need Postgres) run via `test:integration`.
export default defineConfig({
  test: {
    projects: [
      {
        resolve: { tsconfigPaths: true },
        test: {
          name: "unit",
          environment: "node",
          include: ["src/**/*.test.ts"],
          exclude: ["**/*.int.test.ts", "**/node_modules/**"],
        },
      },
      {
        plugins: [react()],
        resolve: { tsconfigPaths: true },
        test: {
          name: "component",
          environment: "jsdom",
          include: ["src/**/*.test.tsx"],
          setupFiles: ["src/test/setup-dom.ts"],
        },
      },
    ],
  },
});
