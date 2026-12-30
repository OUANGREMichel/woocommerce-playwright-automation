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
   * Types the title of a new item. Shortly after leaving the field, WordPress contacts the server to
   * save a draft, and ignores clicks on "Publish" meanwhile. Nothing on the page tells when it is
   * over: no draft is saved when the title was typed before the text editor finished loading.
   */
  async fillNewTitle(title: Locator, value: string): Promise<void> {
    await title.fill(value);
    const autosave = this.page.waitForRequest(
      (request) => request.postData()?.includes('action=heartbeat') ?? false,
    );
    await title.blur();
    await (await autosave).response();
  }

  async save(button: 'Publish' | 'Update', confirmation: RegExp): Promise<void> {
    const submit = this.box.getByRole('button', { name: button, exact: true });
    // During an autosave WordPress ignores clicks but only signals it with a CSS class, which
    // Playwright's actionability checks do not consider.
    await expect(submit).not.toContainClass('disabled');
    await submit.click();
    await expect(this.page.getByText(confirmation)).toBeVisible();
  }
}
