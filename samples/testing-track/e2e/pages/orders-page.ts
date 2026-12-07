import { expect, type Locator, type Page } from '@playwright/test';

/** The orders page in one place: if a label or a button changes, only this file changes. */
export class OrdersPage {
  readonly customer: Locator;
  readonly reference: Locator;
  readonly total: Locator;
  readonly add: Locator;
  readonly list: Locator;
  readonly error: Locator;

  constructor(private readonly page: Page) {
    this.customer = page.getByLabel('Customer');
    this.reference = page.getByLabel('Reference');
    this.total = page.getByLabel('Total');
    this.add = page.getByRole('button', { name: 'Add order' });
    this.list = page.getByTestId('orders');
    this.error = page.getByRole('alert');
  }

  async open() {
    await this.page.goto('/');
  }

  async addOrder(order: { customer?: string; reference: string; total: string }) {
    if (order.customer) await this.customer.fill(order.customer);
    await this.reference.fill(order.reference);
    await this.total.fill(order.total);
    await this.add.click();
  }

  async expectOrderListed(text: string) {
    await expect(this.list).toContainText(text);
  }
}
