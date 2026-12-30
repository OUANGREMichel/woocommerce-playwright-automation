import type { Locator, Page } from '@playwright/test';
import { OrderTotals } from '../components/order-totals.ts';

export class CartPage {
  readonly totals: OrderTotals;
  readonly items: Locator;
  readonly emptyMessage: Locator;
  readonly notice: Locator;
  readonly proceedToCheckout: Locator;
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
    this.totals = new OrderTotals(page);
    // Excludes the header row and the "Loading products in cart…" placeholders.
    this.items = page
      .getByRole('table', { name: 'Products in cart' })
      .getByRole('row')
      .filter({ has: page.getByRole('spinbutton') });
    this.emptyMessage = page.getByRole('heading', { name: 'Your cart is empty' });
    this.notice = page.getByRole('main').getByRole('alert');
    this.proceedToCheckout = page.getByRole('link', { name: 'Proceed to Checkout' });
  }

  async open(): Promise<void> {
    await this.page.goto('/cart/');
  }

  item(name: string): Locator {
    // Matched on text: products hidden from the catalogue have no link in the cart.
    return this.items.filter({ hasText: name });
  }

  quantity(name: string): Locator {
    return this.item(name).getByRole('spinbutton');
  }

  increaseButton(name: string): Locator {
    return this.item(name).getByRole('button', { name: /^Increase quantity/ });
  }

  async setQuantity(name: string, quantity: number): Promise<void> {
    await this.quantity(name).fill(String(quantity));
  }

  async remove(name: string): Promise<void> {
    await this.item(name)
      .getByRole('button', { name: /^Remove .* from cart$/ })
      .click();
  }
}
