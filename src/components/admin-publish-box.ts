import { type Locator, type Page, expect } from '@playwright/test';

/** The "Publish" box of the classic WordPress editor, shared by products and coupons. */
export class AdminPublishBox {
  private readonly page: Page;
  private readonly box: Locator;

  constructor(page: Page) {
    this.page = page;
    this.box = page.getByRole('region', { name: 'Publish' });
  }

  /**
   * Types the title of a new item. Leaving the field starts a first autosave shortly afterwards, and
   * a click on "Publish" is ignored meanwhile. The trash link only appears once it is done.
   */
  async fillNewTitle(title: Locator, value: string): Promise<void> {
    await title.fill(value);
    await title.blur();
    await expect(this.box.getByRole('link', { name: 'Move to Trash' })).toBeVisible();
  }

  async save(button: 'Publish' | 'Update', confirmation: RegExp): Promise<void> {
    const submit = this.box.getByRole('button', { name: button, exact: true });
    // During a periodic autosave WordPress ignores clicks but only signals it with a CSS class, which
    // Playwright's actionability checks do not consider.
    await expect(submit).not.toContainClass('disabled');
    await submit.click();
    await expect(this.page.getByText(confirmation)).toBeVisible();
  }
}
