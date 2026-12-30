import { type Locator, type Page, expect } from '@playwright/test';
import { type Cents, formatPrice } from '../support/money.ts';

export interface ExpectedTotals {
  subtotal?: Cents;
  discount?: Cents;
  delivery?: Cents;
  total: Cents;
}

/**
 * The totals and coupon area shared by the cart and checkout blocks.
 * Total rows are plain divs without role or label, hence the block's own class names.
 */
export class OrderTotals {
  readonly couponError: Locator;
  private readonly page: Page;
  private readonly rows: Locator;

  constructor(page: Page) {
    this.page = page;
    this.rows = page.locator('.wc-block-components-totals-item').filter({ visible: true });
    this.couponError = page
      .getByRole('main')
      .getByRole('alert')
      .filter({ hasText: /coupon/i });
  }

  row(label: string | RegExp): Locator {
    return this.rows.filter({
      has: this.page.locator('.wc-block-components-totals-item__label', { hasText: label }),
    });
  }

  value(label: string | RegExp): Locator {
    return this.row(label).locator('.wc-block-components-totals-item__value');
  }

  async expectTotals({ subtotal, discount, delivery, total }: ExpectedTotals): Promise<void> {
    await expect(this.value(/^(Estimated total|Total)$/)).toHaveText(formatPrice(total));
    if (subtotal !== undefined) {
      await expect(this.value('Subtotal')).toHaveText(formatPrice(subtotal));
    }
    if (discount !== undefined) {
      await expect(this.value('Discount')).toHaveText(`-${formatPrice(discount)}`);
    }
    if (delivery !== undefined) {
      await expect(this.value(/^(Shipping|Delivery|\w+ delivery)$/)).toHaveText(
        delivery === 0 ? 'Free' : formatPrice(delivery),
      );
    }
  }

  async applyCoupon(code: string): Promise<void> {
    const input = this.page.getByRole('textbox', { name: 'Enter code' });
    if (!(await input.isVisible())) {
      await this.page.getByRole('button', { name: 'Add coupons' }).click();
    }
    await input.fill(code);
    await this.page.getByRole('button', { name: 'Apply', exact: true }).click();
  }

  removeCouponButton(code: string): Locator {
    return this.page.getByRole('button', { name: `Remove coupon "${code}"` });
  }
}
