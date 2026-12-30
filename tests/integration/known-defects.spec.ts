import { cards } from '../../src/data/cards.ts';
import { expect, test } from '../../src/fixtures/index.ts';

/**
 * Expected behaviour that the application does not provide, reported in docs/defects.md.
 * `test.fail()` keeps the run green while the defect exists and breaks it once it is fixed. It is
 * called just before the assertion concerned: a failure of the preparation is still a failure.
 */
test.describe('Known defects', { tag: '@integration' }, () => {
  test(
    'DEF-001 a quantity lowered by the shop must be confirmed by the shopper',
    { tag: ['@R01', '@R02'], annotation: { type: 'defect', description: 'DEF-001' } },
    async ({ adminApi, checkoutPage, customer, data, page, session }) => {
      const product = await data.product({ regular_price: '20.00', stock_quantity: 5 });
      await session.addItem(product.id, 3);
      await checkoutPage.open();
      await checkoutPage.payByCard(cards.approved);
      await checkoutPage.totals.expectTotals({ total: 6600 });
      await adminApi.products.update(product.id, { stock_quantity: 2 });

      const answer = page.waitForResponse(
        (response) =>
          response.request().method() === 'POST' && response.url().includes('/store/v1/checkout'),
      );
      await checkoutPage.placeOrder();

      const status = (await answer).status();
      test.fail(true, 'DEF-001');
      expect(status, `checkout of ${customer.email}`).toBe(409);
    },
  );

  test(
    'DEF-002 a customer opening the orders screen gets a proper refusal',
    { tag: '@R05', annotation: { type: 'defect', description: 'DEF-002' } },
    async ({ customer, page }) => {
      const response = await page.goto('/wp-admin/admin.php?page=wc-orders');

      expect(response, 'the page answered').not.toBeNull();
      test.fail(true, 'DEF-002');
      expect(response?.status(), `answer to ${customer.email}`).toBe(403);
    },
  );

  test(
    'DEF-003 the lines of the order summary add up to the total',
    { tag: ['@R02', '@R04'], annotation: { type: 'defect', description: 'DEF-003' } },
    async ({ cartPage, data, session }) => {
      const product = await data.product({ regular_price: '34.50' });
      const { code } = await data.coupon({ discount_type: 'percent', amount: '10' });
      await session.addItem(product.id, 3);
      await session.applyCoupon(code);

      await cartPage.open();

      // 103.50 - 10.35 + 6.00 = 99.15; the discount is displayed as 10.36.
      await cartPage.totals.expectTotals({ total: 9915 });
      test.fail(true, 'DEF-003');
      await cartPage.totals.expectTotals({ subtotal: 10350, discount: 1035, total: 9915 });
    },
  );
});
