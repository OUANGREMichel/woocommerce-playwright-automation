import type { Locator, Page } from '@playwright/test';

export class ProductPage {
  readonly heading: Locator;
  readonly price: Locator;
  readonly variationPrice: Locator;
  readonly outOfStock: Locator;
  readonly addToCartButton: Locator;
  readonly quantity: Locator;
  readonly notice: Locator;
  private readonly page: Page;

  constructor(page: Page) {
    const main = page.getByRole('main');
    this.page = page;
    this.heading = main.getByRole('heading', { level: 1 });
    // The price paragraphs carry no role or label; "price" is WooCommerce's documented theme hook.
    this.price = main.locator('.summary p.price');
    this.variationPrice = main.locator('.woocommerce-variation-price');
    this.outOfStock = main.getByText('Out of stock', { exact: true });
    this.addToCartButton = main.getByRole('button', { name: 'Add to cart', exact: true });
    this.quantity = main.getByRole('spinbutton', { name: /quantity$/ });
    this.notice = page.getByRole('alert').filter({ hasText: /cart/ });
  }

  async open(slug: string): Promise<void> {
    await this.page.goto(`/product/${slug}/`);
  }

  async chooseVariation({ color, size }: { color: string; size: string }): Promise<void> {
    await this.page.getByRole('combobox', { name: 'Color' }).selectOption(color);
    await this.page.getByRole('combobox', { name: 'Size' }).selectOption(size);
  }

  async addToCart(quantity = 1): Promise<void> {
    if (quantity !== 1) await this.quantity.fill(String(quantity));
    await this.addToCartButton.click();
  }
}
