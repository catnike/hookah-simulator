import { defineConfig } from "@playwright/test";
const url = process.env.GAME_URL || "http://127.0.0.1:4282/hookah-simulator/";
export default defineConfig({
  testDir: "tests/e2e",
  workers: 1,
  timeout: process.env.CI ? 240000 : 90000,
  expect: { timeout: process.env.CI ? 45000 : 14000 },
  reporter: "line",
  use: {
    baseURL: url,
    browserName: "chromium",
    channel: process.env.LOCAL_CHROME ? "chrome" : undefined,
    launchOptions: { args: ["--enable-unsafe-swiftshader"] },
    screenshot: "only-on-failure",
    actionTimeout: process.env.CI ? 45000 : 12000,
  },
  webServer: process.env.GAME_URL
    ? undefined
    : {
        command: "npm run preview -- --host 127.0.0.1 --port 4282 --strictPort",
        url,
        reuseExistingServer: !process.env.CI,
      },
});
