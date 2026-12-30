import type { Page } from '@playwright/test';
import { AdminPublishBox } from '../../components/admin-publish-box.ts';

export class CouponEditor {
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async publish(coupon: { code: string; percent: number; minimumSpend: string }): Promise<void> {
    await this.page.goto('/wp-admin/post-new.php?post_type=shop_coupon');
    const publishBox = new AdminPublishBox(this.page);
    await publishBox.fillNewTitle(
      this.page.getByRole('textbox', { name: 'Coupon code' }),
      coupon.code,
    );
    await this.page
      .getByRole('combobox', { name: 'Discount type' })
      .selectOption('Percentage discount');
    await this.page.getByRole('textbox', { name: 'Coupon amount' }).fill(String(coupon.percent));
    await this.page.getByRole('tab', { name: 'Usage restriction' }).click();
    await this.page.getByRole('textbox', { name: 'Minimum spend' }).fill(coupon.minimumSpend);
    await publishBox.save('Publish', /^Coupon updated\./);
  }
}
