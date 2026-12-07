import { test, expect } from '@playwright/test';

// Every run uses new references, so the tests don't depend on what earlier runs left in the database.
const unique = (prefix: string) => `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

test('a new order appears in the list', async ({ page }) => {
  const reference = unique('E2E');
  await page.goto('/');

  await page.getByLabel('Customer').fill('Sara');
  await page.getByLabel('Reference').fill(reference);
  await page.getByLabel('Total').fill('250');
  await page.getByRole('button', { name: 'Add order' }).click();

  await expect(page.getByTestId('orders')).toContainText(`${reference} — Sara — 250.00`);
  await expect(page.getByLabel('Customer')).toBeEmpty(); // the form is cleared after saving
});

test('the server rejects an order without a customer', async ({ page }) => {
  await page.goto('/');

  await page.getByLabel('Reference').fill(unique('E2E'));
  await page.getByLabel('Total').fill('99');
  await page.getByRole('button', { name: 'Add order' }).click();

  await expect(page.getByRole('alert')).toHaveText('Customer is required.');
});

test('a duplicate reference shows the conflict message', async ({ page, request }) => {
  const reference = unique('DUP');
  const first = await request.post('/api/orders', { data: { reference, customer: 'Omar', total: 10 } });
  expect(first.status()).toBe(201);

  await page.goto('/');
  await page.getByLabel('Customer').fill('Mona');
  await page.getByLabel('Reference').fill(reference);
  await page.getByLabel('Total').fill('20');
  await page.getByRole('button', { name: 'Add order' }).click();

  await expect(page.getByRole('alert')).toContainText('already exists');
});
