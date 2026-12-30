import type { Page } from '@playwright/test';
import { AdminPublishBox } from '../../components/admin-publish-box.ts';

export class ProductEditor {
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async openNew(): Promise<void> {
    await this.page.goto('/wp-admin/post-new.php?post_type=product');
  }

  async open(id: number): Promise<void> {
    await this.page.goto(`/wp-admin/post.php?post=${id}&action=edit`);
  }

  async setName(name: string): Promise<void> {
    await new AdminPublishBox(this.page).fillNewTitle(
      this.page.getByRole('textbox', { name: 'Product name' }),
      name,
    );
  }

  async setRegularPrice(price: string): Promise<void> {
    await this.page.getByRole('tab', { name: 'General' }).click();
    await this.page.getByRole('textbox', { name: /^Regular price/ }).fill(price);
  }

  async setStock(quantity: number): Promise<void> {
    await this.page.getByRole('tab', { name: 'Inventory' }).click();
    await this.page.getByRole('checkbox', { name: 'Stock management' }).check();
    await this.page.getByRole('spinbutton', { name: 'Quantity' }).fill(String(quantity));
  }

  async chooseCategory(name: string): Promise<void> {
    await this.page.getByRole('checkbox', { name, exact: true }).check();
  }

  async save(button: 'Publish' | 'Update'): Promise<void> {
    await new AdminPublishBox(this.page).save(button, /^Product (published|updated)\./);
  }

  /** The id WordPress assigned, available once the product is saved. */
  id(): number {
    return Number(new URL(this.page.url()).searchParams.get('post'));
  }
}
