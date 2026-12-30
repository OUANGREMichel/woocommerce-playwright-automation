import type { Locator, Page } from '@playwright/test';

type SortOption = 'Sort by price: low to high' | 'Sort by price: high to low';

/** A list of products: the shop home, a category or search results. */
export class ListingPage {
  readonly heading: Locator;
  readonly resultCount: Locator;
  readonly emptyMessage: Locator;
  readonly productNames: Locator;
  readonly pagination: Locator;
  private readonly page: Page;
  private readonly sidebar: Locator;

  constructor(page: Page) {
    const main = page.getByRole('main');
    this.page = page;
    this.sidebar = page.getByRole('complementary');
    this.heading = main.getByRole('heading', { level: 1 });
    this.resultCount = main.getByRole('status').first();
    this.emptyMessage = page.getByText('No products were found matching your selection.');
    this.productNames = main.getByRole('listitem').getByRole('heading', { level: 2 });
    this.pagination = main.getByRole('navigation', { name: 'Product Pagination' }).first();
  }

  async openCategory(slug: string, query: Record<string, string> = {}): Promise<void> {
    await this.page.goto(`/product-category/${slug}/?${new URLSearchParams(query).toString()}`);
  }

  card(name: string): Locator {
    return this.page
      .getByRole('main')
      .getByRole('listitem')
      .filter({ has: this.page.getByRole('heading', { level: 2, name, exact: true }) });
  }

  async openProduct(name: string): Promise<void> {
    await this.card(name).getByRole('heading', { name }).click();
  }

  async sortBy(option: SortOption): Promise<void> {
    await this.page.getByRole('combobox', { name: 'Shop order' }).first().selectOption(option);
    await this.page.waitForURL(/orderby=/);
  }

  async goToPage(number: number): Promise<void> {
    await this.pagination.getByRole('link', { name: `Page ${number}` }).click();
  }

  /** Follows a sidebar link: a category or an attribute value. */
  async chooseInSidebar(name: string): Promise<void> {
    await this.sidebar.getByRole('link', { name, exact: true }).click();
  }

  sidebarLink(name: string): Locator {
    return this.sidebar.getByRole('link', { name, exact: true });
  }
}
