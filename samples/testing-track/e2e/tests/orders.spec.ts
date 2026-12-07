import { test, expect } from '@playwright/test';
import { OrdersPage } from '../pages/orders-page';

// Every run uses new references, so the tests don't depend on what earlier runs left in the database.
const unique = (prefix: string) => `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

test('a new order appears in the list', async ({ page }) => {
  const orders = new OrdersPage(page);
  const reference = unique('E2E');
  await orders.open();

  await orders.addOrder({ customer: 'Sara', reference, total: '250' });

  await orders.expectOrderListed(`${reference} — Sara — 250.00`);
  await expect(orders.customer).toBeEmpty(); // the form is cleared after saving
});

test('the server rejects an order without a customer', async ({ page }) => {
  const orders = new OrdersPage(page);
  await orders.open();

  await orders.addOrder({ reference: unique('E2E'), total: '99' });

  await expect(orders.error).toHaveText('Customer is required.');
});

test('a duplicate reference shows the conflict message', async ({ page, request }) => {
  const reference = unique('DUP');
  const first = await request.post('/api/orders', { data: { reference, customer: 'Omar', total: 10 } });
  expect(first.status()).toBe(201);

  const orders = new OrdersPage(page);
  await orders.open();
  await orders.addOrder({ customer: 'Mona', reference, total: '20' });

  await expect(orders.error).toContainText('already exists');
});
