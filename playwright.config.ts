import { defineConfig, devices } from "@playwright/test";

const WEB_URL = process.env.E2E_WEB_URL ?? "http://localhost:3000";
const API_URL = process.env.E2E_API_URL ?? "http://localhost:4000";
const USE_EXTERNAL_SERVERS = process.env.E2E_EXTERNAL_SERVERS === "1";

/**
 * Phase 11 · Step 11.5 — Playwright End-to-End Test Configuration.
 * Defines two explicit projects:
 *  1. `chromium-consumer`: Full 10-step consumer application flows on Desktop Chromium
 *  2. `mcp-independent`: Direct HTTP /api/eval/token -> /mcp verification with zero frontend usage
 */
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : undefined,
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  reporter: [
    ["list"],
    ["html", { outputFolder: "playwright-report", open: "never" }],
    ["json", { outputFile: "packages/evaluation/reports/e2e-playwright.report.json" }],
  ],
  use: {
    baseURL: WEB_URL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium-consumer",
      testMatch: /consumer-.*\.spec\.ts|genie-workspace\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        baseURL: WEB_URL,
      },
    },
    {
      name: "mcp-independent",
      testMatch: /mcp-independent\.spec\.ts/,
      use: {
        baseURL: API_URL,
      },
    },
  ],
  ...(USE_EXTERNAL_SERVERS
    ? {}
    : {
        webServer: [
          {
            command: "pnpm dev:api",
            url: `${API_URL}/api/health`,
            reuseExistingServer: true,
            timeout: 120_000,
          },
          {
            command: "pnpm dev:web",
            url: WEB_URL,
            reuseExistingServer: true,
            timeout: 120_000,
          },
        ],
      }),
});
