import { test, expect } from '@playwright/test';

// playwright.config.ts starts the API with webServer and runs headless.
test('a new order appears in the list', async ({ page }) => {
  await page.goto('/');

  await page.getByLabel('Customer').fill('Sara');
  await page.getByLabel('Reference').fill(`E2E-${Date.now()}`);
  await page.getByLabel('Total').fill('250');
  await page.getByRole('button', { name: 'Add order' }).click();

  // Retries until the text appears; no fixed sleeps.
  await expect(page.getByTestId('orders')).toContainText('Sara');
});
