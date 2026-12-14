import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/browser",
  workers: 1,
  timeout: 45000,
  expect: { timeout: 15000 },
  use: {
    baseURL: "http://127.0.0.1:4186",
    channel: process.env.BROWSER_CHANNEL ?? "msedge",
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
    viewport: { width: 1280, height: 800 },
  },
  webServer: {
    command: "npm run preview -- --port 4186 --host 127.0.0.1 --strictPort",
    url: "http://127.0.0.1:4186",
    reuseExistingServer: true,
  },
});
