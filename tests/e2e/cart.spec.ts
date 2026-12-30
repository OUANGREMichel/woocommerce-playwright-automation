import { backpack, headlamp } from '../../src/data/reference-catalog.ts';
import { expect, test } from '../../src/fixtures/index.ts';
import { signIn } from '../../src/support/sign-in.ts';

test.describe('Cart', { tag: ['@e2e', '@R06'] }, () => {
  test(
    'products added from their pages are totalled',
    { tag: ['@smoke', '@critical', '@mobile'] },
    async ({ cartPage, productPage }) => {
      await productPage.open(headlamp.slug);
      await productPage.addToCart(2);
      await expect(productPage.notice).toContainText('added to your cart');
      await productPage.open(backpack.slug);
      await productPage.addToCart();
      await expect(productPage.notice).toContainText('added to your cart');

      await cartPage.open();

      await expect(cartPage.items).toHaveCount(2);
      await expect(cartPage.quantity(headlamp.name)).toHaveValue('2');
      // 2 x 34.50 + 89.90, standard delivery 6.00.
      await cartPage.totals.expectTotals({ subtotal: 15890, delivery: 600, total: 16490 });
    },
  );

  test('changing a quantity recalculates and is kept after a reload', async ({
    cartPage,
    data,
    page,
    session,
  }) => {
    const product = await data.product({ regular_price: '15.00' });
    await session.addItem(product.id);
    await cartPage.open();

    await cartPage.setQuantity(product.name, 3);
    await cartPage.totals.expectTotals({ subtotal: 4500, total: 5100 });
    await page.reload();

    await expect(cartPage.quantity(product.name)).toHaveValue('3');
    await cartPage.totals.expectTotals({ subtotal: 4500, total: 5100 });
  });

  test('removing products one by one empties the cart', async ({ cartPage, data, session }) => {
    const first = await data.product();
    const second = await data.product();
    await session.addItem(first.id);
    await session.addItem(second.id);
    await cartPage.open();

    await cartPage.remove(first.name);
    await expect(cartPage.items).toHaveCount(1);
    await expect(cartPage.item(second.name)).toBeVisible();

    await cartPage.remove(second.name);
    await expect(cartPage.emptyMessage).toBeVisible();
    expect((await session.getCart()).items).toEqual([]);
  });

  test(
    'the quantity stops at the available stock',
    { tag: ['@negative', '@R01'] },
    async ({ cartPage, data, session }) => {
      const product = await data.product({ stock_quantity: 2 });
      await session.addItem(product.id);
      await cartPage.open();

      await cartPage.increaseButton(product.name).click();

      await expect(cartPage.quantity(product.name)).toHaveValue('2');
      await expect(cartPage.increaseButton(product.name)).toBeDisabled();
    },
  );

  test('the cart of a customer survives signing out and in again', async ({
    accountPage,
    cartPage,
    context,
    customer,
    data,
    session,
  }) => {
    const product = await data.product();
    await session.addItem(product.id, 2);
    await accountPage.open();
    await accountPage.goTo('Log out');
    await expect(accountPage.loginButton).toBeVisible();
    await cartPage.open();
    await expect(cartPage.emptyMessage).toBeVisible();

    await signIn(context, customer);
    await cartPage.open();

    await expect(cartPage.quantity(product.name)).toHaveValue('2');
  });
});

test.describe('Promotion codes in the cart', { tag: ['@e2e', '@R04'] }, () => {
  test(
    'a valid code is applied, then removed',
    { tag: '@critical' },
    async ({ cartPage, data, session }) => {
      const product = await data.product({ regular_price: '40.00' });
      const { code } = await data.coupon({ discount_type: 'percent', amount: '25' });
      await session.addItem(product.id, 2);
      await cartPage.open();

      await cartPage.totals.applyCoupon(code);
      await cartPage.totals.expectTotals({ subtotal: 8000, discount: 2000, total: 6600 });

      await cartPage.totals.removeCouponButton(code).click();
      await cartPage.totals.expectTotals({ subtotal: 8000, total: 8600 });
      await expect(cartPage.totals.row('Discount')).toHaveCount(0);
    },
  );

  test(
    'refused codes explain why and leave the price unchanged',
    { tag: '@negative' },
    async ({ cartPage, data, session }) => {
      const product = await data.product({ regular_price: '40.00' });
      const expired = await data.coupon({
        discount_type: 'percent',
        amount: '25',
        date_expires: '2020-01-01T00:00:00',
      });
      await session.addItem(product.id);
      await cartPage.open();

      await cartPage.totals.applyCoupon('unknown-code');
      await expect(cartPage.totals.couponError).toContainText('does not exist');

      await cartPage.totals.applyCoupon(expired.code);
      await expect(cartPage.totals.couponError).toContainText('has expired');
      await cartPage.totals.expectTotals({ subtotal: 4000, total: 4600 });
    },
  );
});
