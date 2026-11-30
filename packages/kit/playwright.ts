import { defineConfig, devices } from "@playwright/test";

/** An app's Playwright config: its specs in `src/`, against `pnpm dev` on `port`. */
export const config = (port: number) =>
  defineConfig({
    testDir: "./src",
    testMatch: "**/*.spec.ts", // *.test.ts are node --test's
    use: {
      baseURL: `http://localhost:${port}`,
    },
    projects: [
      {
        name: "chromium",
        use: { ...devices["Desktop Chrome"] },
      },
    ],
    webServer: {
      command: "pnpm dev",
      env: { CONVEX_AGENT_MODE: "anonymous" },
      url: `http://localhost:${port}`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  });
