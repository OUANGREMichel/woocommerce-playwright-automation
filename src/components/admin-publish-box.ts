import { type Page, expect } from '@playwright/test';

/** The "Publish" box of the classic WordPress editor, shared by products and coupons. */
export class AdminPublishBox {
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async save(button: 'Publish' | 'Update', confirmation: RegExp): Promise<void> {
    const submit = this.page
      .getByRole('region', { name: 'Publish' })
      .getByRole('button', { name: button, exact: true });
    // During an autosave WordPress ignores clicks but only signals it with a CSS class, which
    // Playwright's actionability checks do not consider.
    await expect(submit).not.toContainClass('disabled');
    await submit.click();
    await expect(this.page.getByText(confirmation)).toBeVisible();
  }
}
