import { type Locator, type Page, expect } from '@playwright/test';

export class OrderReceivedPage {
  readonly confirmation: Locator;
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
    this.confirmation = page.getByText('Thank you. Your order has been received.');
  }

  /** Waits for the confirmation and returns the order id it announces. */
  async expectConfirmed(): Promise<number> {
    // Payment, stock, e-mails, then a redirect: bounded by the navigation timeout.
    await this.page.waitForURL(/\/order-received\//);
    await expect(this.confirmation).toBeVisible();
    const id = /order-received\/(\d+)/.exec(this.page.url())?.[1];
    expect(id, 'order id in the confirmation URL').toBeDefined();
    return Number(id);
  }

  detail(label: 'Order number' | 'Total' | 'Payment method' | 'Email'): Locator {
    return this.page
      .getByRole('listitem')
      .filter({ hasText: `${label}:` })
      .getByRole('strong');
  }

  row(name: string | RegExp): Locator {
    return this.page.getByRole('table').getByRole('row', { name });
  }
}
