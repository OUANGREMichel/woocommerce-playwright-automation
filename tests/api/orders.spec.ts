import type { TestData } from '../../src/data/test-data.ts';
import { expect, test } from '../../src/fixtures/index.ts';
import { toCents } from '../../src/support/money.ts';

/** A paid order of 3 units at 20.00, out of a stock of 10. */
async function paidOrder(data: TestData) {
  const product = await data.product({ regular_price: '20.00', stock_quantity: 10 });
  const order = await data.order({
    set_paid: true,
    payment_method: 'sandbox_card',
    transaction_id: 'sandbox_ch_prepared',
    billing: data.address(),
    shipping: data.address(),
    line_items: [{ product_id: product.id, quantity: 3 }],
  });
  return { product, order, lineId: order.line_items[0]?.id ?? 0 };
}

test.describe('Order lifecycle API', { tag: ['@api', '@R07'] }, () => {
  test(
    'payment takes the goods out of stock',
    { tag: ['@critical', '@R01'] },
    async ({ adminApi, data }) => {
      const { product, order } = await paidOrder(data);

      expect(order).toMatchObject({ status: 'processing' });
      expect((await adminApi.products.get(product.id)).stock_quantity).toBe(7);
    },
  );

  // Stock after each transition, from a stock of 10 and an order of 3.
  for (const { path, stock } of [
    { path: ['completed'], stock: 7 },
    { path: ['on-hold'], stock: 7 },
    { path: ['cancelled'], stock: 10 },
    { path: ['cancelled', 'processing'], stock: 7 },
    { path: ['cancelled', 'cancelled'], stock: 10 },
  ] as const) {
    test(
      `processing -> ${path.join(' -> ')} leaves ${stock} in stock`,
      { tag: '@R01' },
      async ({ adminApi, data }) => {
        const { product, order } = await paidOrder(data);

        for (const status of path) await adminApi.orders.setStatus(order.id, status);

        expect((await adminApi.orders.get(order.id)).status).toBe(path.at(-1));
        expect((await adminApi.products.get(product.id)).stock_quantity).toBe(stock);
      },
    );
  }

  test('a partial refund keeps the order open and restocks the returned unit', async ({
    adminApi,
    data,
  }) => {
    const { product, order, lineId } = await paidOrder(data);

    const refund = await adminApi.orders.refund(order.id, {
      amount: '20.00',
      api_refund: true,
      api_restock: true,
      line_items: [{ id: lineId, quantity: 1, refund_total: 20 }],
    });

    expect(refund).toMatchObject({ amount: '20.00', refunded_payment: true });
    const refreshed = await adminApi.orders.get(order.id);
    expect(refreshed.status).toBe('processing');
    expect(refreshed.refunds.map((entry) => toCents(entry.total))).toEqual([-2000]);
    expect((await adminApi.products.get(product.id)).stock_quantity).toBe(8);
  });

  test('refunding the whole amount closes the order', async ({ adminApi, data }) => {
    const { order } = await paidOrder(data);

    await adminApi.orders.refund(order.id, { amount: '35.00', api_refund: true });
    await adminApi.orders.refund(order.id, { amount: '25.00', api_refund: true });

    expect((await adminApi.orders.get(order.id)).status).toBe('refunded');
  });

  test(
    'no more than the amount paid can be refunded',
    { tag: ['@critical', '@negative'] },
    async ({ adminApi, data }) => {
      const { order } = await paidOrder(data);
      await adminApi.orders.refund(order.id, { amount: '50.00', api_refund: true });

      await expect(
        adminApi.orders.refund(order.id, { amount: '10.01', api_refund: true }),
      ).rejects.toMatchObject({ status: 500 });

      const { refunds } = await adminApi.orders.get(order.id);
      expect(refunds.map((entry) => toCents(entry.total))).toEqual([-5000]);
    },
  );

  test('an unknown status is rejected', { tag: '@negative' }, async ({ adminContext, data }) => {
    const { order } = await paidOrder(data);

    const response = await adminContext.put(`/wp-json/wc/v3/orders/${order.id}`, {
      data: { status: 'teleported' },
    });

    expect(response.status()).toBe(400);
  });
});
