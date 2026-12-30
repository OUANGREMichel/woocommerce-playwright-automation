import { cards } from '../../src/data/cards.ts';
import { expect, test } from '../../src/fixtures/index.ts';

test.describe('Checkout integrity', { tag: ['@integration', '@critical'] }, () => {
  test(
    'a price raised during the checkout must be confirmed before it is charged',
    { tag: '@R02' },
    async ({ adminApi, checkoutPage, customer, data, db, orderReceivedPage, session }) => {
      const product = await data.product({ regular_price: '40.00' });
      await session.addItem(product.id);
      await checkoutPage.open();
      await checkoutPage.payByCard(cards.approved);
      await checkoutPage.totals.expectTotals({ total: 4600 });

      await adminApi.products.update(product.id, { regular_price: '55.00' });
      await checkoutPage.placeOrder();

      await expect(checkoutPage.notice).toContainText(
        'The order total changed from €46.00 to €61.00',
      );
      await checkoutPage.totals.expectTotals({ total: 6100 });
      expect(await db.orderStatuses(customer.email)).not.toContain('wc-processing');

      await checkoutPage.placeOrder();
      const order = await adminApi.orders.get(await orderReceivedPage.expectConfirmed());
      expect(order.total).toBe('61.00');
    },
  );

  test(
    'a price lowered during the checkout benefits the shopper',
    { tag: '@R02' },
    async ({ adminApi, checkoutPage, customer, data, orderReceivedPage, session }) => {
      const product = await data.product({ regular_price: '40.00' });
      await session.addItem(product.id);
      await checkoutPage.open();
      await checkoutPage.payByCard(cards.approved);
      await checkoutPage.totals.expectTotals({ total: 4600 });

      await adminApi.products.update(product.id, { regular_price: '30.00' });
      await checkoutPage.placeOrder();

      const order = await adminApi.orders.get(await orderReceivedPage.expectConfirmed());
      expect(order).toMatchObject({ total: '36.00', customer_id: customer.id });
      await expect(orderReceivedPage.detail('Total')).toHaveText('€36.00');
    },
  );

  test(
    'a provider outage loses neither the cart nor the order, and charges once',
    { tag: '@R03' },
    async ({ adminApi, checkoutPage, customer, data, db, orderReceivedPage, page, session }) => {
      const product = await data.product({ stock_quantity: 5 });
      await session.addItem(product.id, 2);
      await checkoutPage.open();
      await checkoutPage.payByCard(cards.providerUnavailable);
      await checkoutPage.placeOrder();
      await expect(checkoutPage.notice).toContainText('temporarily unavailable');

      await page.reload();
      await checkoutPage.expectReady();
      expect((await session.getCart()).items_count).toBe(2);
      await checkoutPage.payByCard(cards.approved);
      await checkoutPage.placeOrder();
      await orderReceivedPage.expectConfirmed();

      expect(await db.orderStatuses(customer.email)).toEqual(['wc-processing']);
      expect((await adminApi.products.get(product.id)).stock_quantity).toBe(3);
    },
  );

  test(
    'double-clicking "Place Order" creates one order',
    { tag: '@R03' },
    async ({ adminApi, checkoutPage, customer, data, db, orderReceivedPage, session }) => {
      const product = await data.product({ stock_quantity: 5 });
      await session.addItem(product.id);
      await checkoutPage.open();
      await checkoutPage.payByCard(cards.approved);

      await checkoutPage.placeOrderButton.dblclick();

      await orderReceivedPage.expectConfirmed();
      expect(await db.orderStatuses(customer.email)).toEqual(['wc-processing']);
      expect((await adminApi.products.get(product.id)).stock_quantity).toBe(4);
    },
  );

  test(
    'a promotion expiring during the checkout is not honoured silently',
    { tag: '@R04' },
    async ({ adminApi, checkoutPage, customer, data, page, session }) => {
      const product = await data.product({ regular_price: '40.00' });
      const coupon = await data.coupon({ discount_type: 'percent', amount: '50' });
      await session.addItem(product.id);
      await session.applyCoupon(coupon.code);
      await checkoutPage.open();
      await checkoutPage.totals.expectTotals({ discount: 2000, total: 2600 });

      await adminApi.coupons.update(coupon.id, { date_expires: '2020-01-01T00:00:00' });
      await checkoutPage.payByCard(cards.approved);
      await checkoutPage.placeOrder();

      await expect(checkoutPage.notice.filter({ hasText: /coupon/i }).first()).toBeVisible();
      await expect(page).toHaveURL(/\/checkout\/$/);
      const paid = await adminApi.orders.list({ customer: customer.id, status: 'processing' });
      expect(paid.items).toEqual([]);
    },
  );

  test(
    'a single-use promotion is consumed by the first order',
    { tag: '@R04' },
    async ({ data, newShopper }) => {
      const product = await data.product();
      const { code } = await data.coupon({
        discount_type: 'percent',
        amount: '50',
        usage_limit: 1,
      });
      const [first, second] = await Promise.all([newShopper(), newShopper()]);
      for (const shopper of [first, second]) {
        await shopper.addItem(product.id);
        await shopper.applyCoupon(code);
      }
      const order = () => ({
        email: `${code}@example.test`,
        shipping: data.address(),
        payment: { method: 'sandbox_card', card: cards.approved } as const,
      });

      expect((await first.checkout(order())).status).toBe('processing');

      await expect(second.checkout(order())).rejects.toMatchObject({
        message: expect.stringMatching(/usage limit/i),
      });
    },
  );
});
