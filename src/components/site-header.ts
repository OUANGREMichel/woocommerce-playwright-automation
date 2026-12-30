import type { Locator, Page } from '@playwright/test';

export class SiteHeader {
  readonly cartLink: Locator;
  private readonly searchBox: Locator;

  constructor(page: Page) {
    const banner = page.getByRole('banner');
    this.cartLink = banner.getByRole('link', { name: /€[\d.,]+ \d+ items?/ });
    this.searchBox = banner.getByRole('searchbox', { name: 'Search for:' });
  }

  async search(term: string): Promise<void> {
    await this.searchBox.fill(term);
    await this.searchBox.press('Enter');
  }
}
