import { jacket } from '../../src/data/reference-catalog.ts';
import { expect, test } from '../../src/fixtures/index.ts';
import { expectNoNewViolations } from '../../src/support/accessibility.ts';

/** Accepted debt: DEF-004 in docs/defects.md, insufficient contrast in the Storefront theme. */
const cartCount = 'color-contrast @ .cart-contents > .count';
const cartCountAlone = 'color-contrast @ .count';
const inactiveAddToCart = 'color-contrast @ .single_add_to_cart_button';

/**
 * False positives: axe wants the element named by aria-errormessage to be a live region itself,
 * whereas here its parent is one (role="alert"). keyboard.spec.ts asserts the association.
 */
const checkoutErrorMessages = [
  'email',
  'shipping-first_name',
  'shipping-last_name',
  'shipping-address_1',
  'shipping-postcode',
  'shipping-city',
].map((id) => `aria-valid-attr-value @ #${id}`);

test.describe('Automated WCAG A/AA checks', { tag: ['@accessibility', '@R10'] }, () => {
  test('home', async ({ page }) => {
    await page.goto('/');
    await expectNoNewViolations(page, [cartCount]);
  });

  test('category with filters', async ({ listingPage, page }) => {
    await listingPage.openCategory('apparel');
    await expectNoNewViolations(page, [cartCount]);
  });

  test('product with variations', async ({ page, productPage }) => {
    await productPage.open(jacket.slug);
    await expectNoNewViolations(page, [cartCount, inactiveAddToCart]);
  });

  test('sign-in and registration', async ({ accountPage, page }) => {
    await accountPage.open();
    await expectNoNewViolations(page, [cartCount]);
  });

  test('cart', async ({ cartPage, data, page, session }) => {
    const product = await data.product();
    await session.addItem(product.id);
    await cartPage.open();
    await expect(cartPage.items).toHaveCount(1);
    await expectNoNewViolations(page, [cartCountAlone]);
  });

  test('checkout with field errors', async ({ checkoutPage, data, page, session }) => {
    const product = await data.product();
    await session.addItem(product.id);
    await checkoutPage.open();
    await checkoutPage.placeOrder();
    await expect(checkoutPage.notice.first()).toBeVisible();
    await expectNoNewViolations(page, [cartCountAlone, ...checkoutErrorMessages]);
  });
});
