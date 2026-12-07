import { defineConfig, devices } from '@playwright/test';

const port = 5199;
const ci = !!process.env.CI;

export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  expect: { timeout: 5_000 },
  forbidOnly: ci, // a stray test.only must not silently skip the rest in CI
  retries: ci ? 1 : 0, // a retry gives a trace; a test that needs it is still reported as flaky
  reporter: ci ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    headless: true,
    actionTimeout: 5_000, // a broken selector fails in 5 seconds, with its name in the error
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // Starts the real API (and its page) before the tests and stops it after.
  webServer: {
    command: `dotnet run --project ../Orders.Api --urls http://127.0.0.1:${port}`,
    url: `http://127.0.0.1:${port}/api/orders`,
    reuseExistingServer: !ci,
    timeout: 120_000,
    env: { ConnectionStrings__Orders: 'Data Source=e2e.db' },
  },
});
