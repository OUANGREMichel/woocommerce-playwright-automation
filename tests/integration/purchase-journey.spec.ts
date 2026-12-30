import { cards } from '../../src/data/cards.ts';
import { expect, test } from '../../src/fixtures/index.ts';
import { OrderEditor } from '../../src/pages/admin/order-editor.ts';

test.describe('Purchase across channels', { tag: ['@integration', '@R07'] }, () => {
  test(
    'a promotion bought in the browser is consistent in the back office',
    { tag: ['@critical', '@R02', '@R04'] },
    async ({
      accountPage,
      adminApi,
      cartPage,
      checkoutPage,
      data,
      mailbox,
      orderReceivedPage,
      productPage,
    }) => {
      const customer = await data.customer();
      const product = await data.product({ regular_price: '80.00', stock_quantity: 10 });
      const coupon = await data.coupon({
        discount_type: 'fixed_cart',
        amount: '20',
        usage_limit: 1,
      });

      await test.step('sign in and add the product', async () => {
        await accountPage.open();
        await accountPage.logIn(customer);
        await expect(accountPage.navigation).toBeVisible();
        await productPage.open(product.slug);
        await productPage.addToCart(2);
        await expect(productPage.notice).toBeVisible();
      });

      await test.step('apply the promotion', async () => {
        await cartPage.open();
        await cartPage.totals.applyCoupon(coupon.code);
        await expect(cartPage.totals.removeCouponButton(coupon.code)).toBeVisible();
      });

      const orderId = await test.step('pay', async () => {
        await cartPage.proceedToCheckout.click();
        await checkoutPage.expectReady();
        // 160.00 - 20.00 = 140.00: free delivery is available, standard stays selected.
        await checkoutPage.chooseDelivery('Free delivery');
        await checkoutPage.totals.expectTotals({ subtotal: 16000, discount: 2000, total: 14000 });
        await checkoutPage.payByCard(cards.approved);
        await checkoutPage.placeOrder();
        return orderReceivedPage.expectConfirmed();
      });

      await test.step('the order, the stock and the promotion agree', async () => {
        expect(await adminApi.orders.get(orderId)).toMatchObject({
          status: 'processing',
          customer_id: customer.id,
          total: '140.00',
          total_tax: '23.33',
          shipping_total: '0.00',
        });
        expect((await adminApi.products.get(product.id)).stock_quantity).toBe(8);
        expect((await adminApi.coupons.get(coupon.id)).usage_count).toBe(1);
      });

      await test.step('the customer receives the confirmation e-mail', async () => {
        const email = await mailbox.waitForMessage(customer.email, /order/i);
        expect(email.Text).toContain(String(orderId));
        expect(email.Text).toContain('140.00');
      });
    },
  );

  test(
    'an order goes from purchase to partial refund, as seen by both sides',
    { tag: '@critical' },
    async ({ accountPage, adminApi, customer, data, mailbox, managerPage, session }) => {
      const product = await data.product({ regular_price: '30.00', stock_quantity: 10 });
      const orders = new OrderEditor(managerPage);

      const orderId = await test.step('the customer orders 3 units', async () => {
        await session.addItem(product.id, 3);
        const result = await session.checkout({
          email: customer.email,
          shipping: customer.address,
          payment: { method: 'sandbox_card', card: cards.approved },
        });
        return result.order_id;
      });

      await test.step('the manager ships it', async () => {
        await orders.open(orderId);
        await orders.setStatus('Completed');
        await accountPage.open('orders/');
        await expect(accountPage.orderRow(orderId)).toContainText('Completed');
        await mailbox.waitForMessage(customer.email, /on its way/i);
      });

      await test.step('the manager refunds one returned unit', async () => {
        await orders.refundLine(product.name, 1, 3000);
        await expect(orders.notes).toContainText('Sandbox gateway: refunded 30.00.');
      });

      await test.step('amounts, stock and customer view agree', async () => {
        const order = await adminApi.orders.get(orderId);
        expect(order).toMatchObject({ status: 'completed', total: '96.00' });
        expect(order.refunds.map((refund) => refund.total)).toEqual(['-30.00']);
        expect((await adminApi.products.get(product.id)).stock_quantity).toBe(8);
        await accountPage.open(`view-order/${orderId}/`);
        await expect(accountPage.orderTotal).toContainText('€66.00');
      });
    },
  );
});
