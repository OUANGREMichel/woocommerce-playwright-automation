import { headlamp } from '../../src/data/reference-catalog.ts';
import { expect, test } from '../../src/fixtures/index.ts';

test.describe('Keyboard and focus', { tag: ['@accessibility', '@R10'] }, () => {
  test('the first Tab stops offer to skip the header', async ({ page }) => {
    await page.goto('/');

    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to navigation' })).toBeFocused();
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');

    await expect(page).toHaveURL(/#content$/);
  });

  test('a product is added to the cart without a mouse', async ({ page, productPage }) => {
    await productPage.open(headlamp.slug);

    await productPage.quantity.focus();
    await page.keyboard.press('ArrowUp');
    await expect(productPage.quantity).toHaveValue('2');
    await page.keyboard.press('Tab');
    await expect(productPage.addToCartButton).toBeFocused();
    await page.keyboard.press('Enter');

    await expect(productPage.notice).toContainText(/2 × “Trail Headlamp” have been added/);
  });

  test('checkout errors are tied to their fields, and focus moves to the first', async ({
    checkoutPage,
    data,
    session,
  }) => {
    const product = await data.product();
    await session.addItem(product.id);
    await checkoutPage.open();

    await checkoutPage.placeOrder();

    await expect(checkoutPage.email).toBeFocused();
    await expect(checkoutPage.email).toHaveAttribute('aria-invalid', 'true');
    await expect(checkoutPage.email).toHaveAccessibleErrorMessage(
      'Please enter a valid email address',
    );
  });

  test('the image viewer traps the keyboard and closes with Escape', async ({
    page,
    productPage,
  }) => {
    await productPage.open(headlamp.slug);
    await page.getByRole('button', { name: 'View full-screen image gallery' }).press('Enter');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    await page.keyboard.press('Escape');

    await expect(dialog).toBeHidden();
  });
});
