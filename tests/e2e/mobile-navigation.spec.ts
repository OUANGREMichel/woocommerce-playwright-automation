import { headlamp } from '../../src/data/reference-catalog.ts';
import { expect, test } from '../../src/fixtures/index.ts';

test.describe('Mobile navigation', { tag: ['@e2e', '@mobile', '@R08'] }, () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the collapsed menu leads to the account', async ({ accountPage, page }) => {
    await page.goto('/');
    const menu = page.getByRole('button', { name: 'Menu' });
    await expect(menu).toHaveAttribute('aria-expanded', 'false');

    await menu.click();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    await page
      .getByRole('navigation', { name: 'Primary Navigation' })
      .getByRole('link', { name: 'My account' })
      .click();

    await expect(accountPage.loginButton).toBeVisible();
  });

  test('the product page fits the screen without horizontal scrolling', async ({
    page,
    productPage,
  }) => {
    await productPage.open(headlamp.slug);

    await expect(productPage.addToCartButton).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });
});
