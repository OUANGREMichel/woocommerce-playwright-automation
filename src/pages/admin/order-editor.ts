import { type Locator, type Page, expect } from '@playwright/test';
import { type Cents, toDecimal } from '../../support/money.ts';

export class OrderEditor {
  readonly notes: Locator;
  readonly items: Locator;
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
    this.notes = page.getByRole('region', { name: 'Order notes' });
    this.items = page.getByRole('region', { name: 'Items' });
  }

  async open(id: number): Promise<void> {
    await this.page.goto(`/wp-admin/admin.php?page=wc-orders&action=edit&id=${id}`);
  }

  async setStatus(status: 'Completed' | 'Cancelled' | 'Processing'): Promise<void> {
    // The visible control is a select2 widget; the native select behind it has no accessible label.
    await this.page.locator('#order_status').selectOption(status);
    // The page reloads and shows its message before its scripts run: a click on "Refund" would do
    // nothing until then.
    const reloaded = this.page.waitForEvent('load');
    await this.page
      .getByRole('region', { name: 'Order actions' })
      .getByRole('button', { name: 'Update', exact: true })
      .click();
    await reloaded;
    await expect(this.page.getByText('Order updated.')).toBeVisible();
  }

  /** Refunds through the payment gateway. The amount field is computed from the line inputs. */
  async refundLine(productName: string, quantity: number, amount: Cents): Promise<void> {
    await this.items.getByRole('button', { name: 'Refund', exact: true }).click();
    const line = this.items.getByRole('row', { name: productName });
    await line.locator('input.refund_order_item_qty').fill(String(quantity));
    await line.locator('input.refund_order_item_qty').press('Tab');
    await expect(this.items.locator('#refund_amount')).toHaveValue(toDecimal(amount));

    this.page.once('dialog', (dialog) => void dialog.accept());
    await this.items.getByRole('button', { name: /^Refund .* via Sandbox card/ }).click();
  }
}
