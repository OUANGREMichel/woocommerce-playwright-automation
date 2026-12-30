import { headlamp, jacket } from '../../src/data/reference-catalog.ts';
import { expect, test } from '../../src/fixtures/index.ts';

/**
 * Only pages made of reference data, so that two runs render the same pixels.
 * Baselines are produced in the container of scripts/visual.mjs, never on a workstation.
 */
test.describe('Visual regression', { tag: ['@visual', '@R11'] }, () => {
  test('site header', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('banner')).toHaveScreenshot('header.png');
  });

  test('category page', async ({ listingPage, page }) => {
    await listingPage.openCategory('apparel');
    await expect(page).toHaveScreenshot('category.png', { fullPage: true });
  });

  test('product page with variations', async ({ page, productPage }) => {
    await productPage.open(jacket.slug);
    await productPage.chooseVariation({ color: 'Blue', size: 'Large' });
    await expect(productPage.variationPrice).toBeVisible();
    // The viewport only: related products, further down, come in random order.
    await expect(page).toHaveScreenshot('product.png');
  });

  test('cart with a line', async ({ cartPage, page, session }) => {
    const { items } = await session.searchProducts({ sku: headlamp.sku });
    await session.addItem(items[0]?.id ?? 0, 2);
    await cartPage.open();
    await cartPage.totals.expectTotals({ total: 7500 });
    // The page rather than <main>: the cart and checkout blocks are wider than their container.
    await expect(page).toHaveScreenshot('cart.png', { fullPage: true });
  });

  test('checkout showing its errors', async ({ checkoutPage, page, session }) => {
    const { items } = await session.searchProducts({ sku: headlamp.sku });
    await session.addItem(items[0]?.id ?? 0);
    await checkoutPage.open();
    await checkoutPage.placeOrder();
    await expect(checkoutPage.email).toBeFocused();
    await expect(page).toHaveScreenshot('checkout-errors.png', { fullPage: true });
  });

  test('sign-in and registration', async ({ accountPage, page }) => {
    await accountPage.open();
    await expect(page.getByRole('main')).toHaveScreenshot('account.png');
  });

  test('category page on a phone', async ({ listingPage, page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await listingPage.openCategory('apparel');
    await expect(page).toHaveScreenshot('category-mobile.png');
  });
});
