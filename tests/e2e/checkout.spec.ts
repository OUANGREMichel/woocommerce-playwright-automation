import { cards } from '../../src/data/cards.ts';
import { uniqueEmail } from '../../src/data/test-data.ts';
import { expect, test } from '../../src/fixtures/index.ts';

test.describe('Checkout', { tag: ['@e2e', '@R03'] }, () => {
  test(
    'a guest buys a product',
    { tag: ['@smoke', '@critical', '@mobile', '@R02'] },
    async ({ adminApi, cartPage, checkoutPage, data, orderReceivedPage, session }) => {
      const product = await data.product({ regular_price: '45.00' });
      const email = uniqueEmail();
      const address = data.address();
      await session.addItem(product.id, 2);

      await test.step('go from the cart to the checkout', async () => {
        await cartPage.open();
        await cartPage.totals.expectTotals({ subtotal: 9000, delivery: 600, total: 9600 });
        await cartPage.proceedToCheckout.click();
        await checkoutPage.expectReady();
      });

      await test.step('fill in the delivery details and pay', async () => {
        await checkoutPage.email.fill(email);
        await checkoutPage.fillAddress(address);
        await checkoutPage.payByCard(cards.approved);
        await checkoutPage.placeOrder();
      });

      const orderId = await orderReceivedPage.expectConfirmed();
      await expect(orderReceivedPage.detail('Total')).toHaveText('€96.00');
      expect(await adminApi.orders.get(orderId)).toMatchObject({
        status: 'processing',
        total: '96.00',
        customer_id: 0,
        billing: { email, country: 'FR' },
        line_items: [{ product_id: product.id, quantity: 2 }],
      });
    },
  );

  test(
    'a customer buys with the saved address',
    { tag: '@critical' },
    async ({ accountPage, adminApi, checkoutPage, customer, data, orderReceivedPage, session }) => {
      const product = await data.product({ regular_price: '45.00' });
      await session.addItem(product.id);
      await checkoutPage.open();
      await expect(checkoutPage.shippingAddress).toContainText(customer.address.address_1);

      await checkoutPage.payByCard(cards.approved);
      await checkoutPage.placeOrder();

      const orderId = await orderReceivedPage.expectConfirmed();
      expect((await adminApi.orders.get(orderId)).customer_id).toBe(customer.id);
      await accountPage.open('orders/');
      await expect(accountPage.orderRow(orderId)).toContainText('€51.00 for 1 item');
    },
  );

  test(
    'missing details are reported field by field',
    { tag: '@negative' },
    async ({ checkoutPage, data, page, session }) => {
      const product = await data.product();
      await session.addItem(product.id);
      await checkoutPage.open();

      await checkoutPage.placeOrder();

      for (const message of [
        'Please enter a valid email address',
        'Please enter a valid first name',
        'Please enter a valid last name',
        'Please enter a valid address',
        'Please enter a valid postal code',
        'Please enter a valid city',
      ]) {
        await expect(checkoutPage.notice.filter({ hasText: message })).toBeVisible();
      }
      await expect(checkoutPage.email).toBeFocused();
      await expect(page).toHaveURL(/\/checkout\/$/);
    },
  );

  test(
    'the total follows the destination and the delivery method',
    { tag: '@R02' },
    async ({ checkoutPage, data, session }) => {
      const product = await data.product({ regular_price: '34.50' });
      await session.addItem(product.id, 3);
      await checkoutPage.open();
      await checkoutPage.fillAddress(data.address());
      await checkoutPage.chooseDelivery('Express delivery');
      await checkoutPage.totals.expectTotals({ delivery: 1500, total: 11850 });

      await checkoutPage.fillAddress(data.address({ country: 'DE' }));

      await expect(checkoutPage.shippingOptions).toContainText('International delivery');
      await checkoutPage.totals.expectTotals({ delivery: 1190, total: 11454 });
    },
  );

  test(
    'a country without delivery blocks the order',
    { tag: '@negative' },
    async ({ checkoutPage, data, session }) => {
      const product = await data.product();
      await session.addItem(product.id);
      await checkoutPage.open();
      await checkoutPage.email.fill(uniqueEmail());

      await checkoutPage.fillAddress(data.address({ country: 'NL' }));

      await expect(checkoutPage.shippingOptions.getByRole('radio')).toHaveCount(0);
      await expect(checkoutPage.shippingOptions).toContainText(/No (delivery|shipping) options/i);
    },
  );

  test('billing and delivery addresses can differ', async ({
    adminApi,
    checkoutPage,
    data,
    orderReceivedPage,
    session,
  }) => {
    const product = await data.product();
    await session.addItem(product.id);
    await checkoutPage.open();
    await checkoutPage.email.fill(uniqueEmail());
    await checkoutPage.fillAddress(data.address({ country: 'BE' }));
    await checkoutPage.useDifferentBillingAddress(data.address({ country: 'DE' }));
    await checkoutPage.payByCard(cards.approved);
    await checkoutPage.placeOrder();

    const order = await adminApi.orders.get(await orderReceivedPage.expectConfirmed());
    expect(order.billing.country).toBe('DE');
    expect(order.shipping.country).toBe('BE');
  });

  test(
    'a declined card can be replaced and the order placed',
    { tag: '@critical' },
    async ({ adminApi, checkoutPage, customer, data, orderReceivedPage, session }) => {
      const product = await data.product({ stock_quantity: 5 });
      await session.addItem(product.id);
      await checkoutPage.open();
      await checkoutPage.payByCard(cards.declined);
      await checkoutPage.placeOrder();
      await expect(checkoutPage.notice).toContainText('Your card was declined');

      await checkoutPage.payByCard(cards.approved);
      await checkoutPage.placeOrder();

      const orderId = await orderReceivedPage.expectConfirmed();
      const { items } = await adminApi.orders.list({ customer: customer.id, status: 'any' });
      expect(items.map(({ id, status }) => ({ id, status }))).toEqual([
        { id: orderId, status: 'processing' },
      ]);
      expect((await adminApi.products.get(product.id)).stock_quantity).toBe(4);
    },
  );

  test('a bank transfer order is confirmed but not paid', async ({
    adminApi,
    checkoutPage,
    customer,
    data,
    orderReceivedPage,
    session,
  }) => {
    const product = await data.product();
    await session.addItem(product.id);
    await checkoutPage.open();
    await expect(checkoutPage.shippingAddress).toContainText(customer.address.address_1);

    await checkoutPage.payByBankTransfer();
    await checkoutPage.placeOrder();

    const orderId = await orderReceivedPage.expectConfirmed();
    await expect(orderReceivedPage.detail('Payment method')).toHaveText('Direct bank transfer');
    expect((await adminApi.orders.get(orderId)).status).toBe('on-hold');
  });
});
