import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:5173";
const previewURL = "http://localhost:4173";
const offlineShell = "**/offline-shell.spec.ts";

export default defineConfig({
  testDir: "./tests",
  // Tests share seeded accounts, and revoking one account's sessions would sign out a parallel test.
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      testIgnore: offlineShell,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "offline-shell",
      testMatch: offlineShell,
      use: { ...devices["Desktop Chrome"], baseURL: previewURL },
    },
  ],
  webServer: {
    command: "npm --prefix ../frontend run preview:e2e",
    env: { API_PROXY_TARGET: baseURL },
    url: previewURL,
  },
});
