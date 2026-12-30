import { summarize } from '../../src/api/cart-summary.ts';
import { cards } from '../../src/data/cards.ts';
import { uniqueEmail } from '../../src/data/test-data.ts';
import { expect, test } from '../../src/fixtures/index.ts';
import { toCents } from '../../src/support/money.ts';

const byCard = (card: string) => ({ method: 'sandbox_card', card }) as const;

test.describe('Checkout API', { tag: ['@api', '@R03'] }, () => {
  test(
    'the order charges exactly what the cart announced',
    { tag: ['@smoke', '@critical', '@R02'] },
    async ({ adminApi, data, newShopper }) => {
      const product = await data.product({ regular_price: '19.99' });
      const { code } = await data.coupon({ discount_type: 'percent', amount: '15' });
      const shopper = await newShopper();
      const shipping = data.address({ country: 'DE' });
      await shopper.addItem(product.id, 3);
      await shopper.applyCoupon(code);
      const announced = summarize(await shopper.shipTo(shipping));

      const result = await shopper.checkout({
        email: uniqueEmail(),
        shipping,
        payment: byCard(cards.approved),
      });

      expect(result).toMatchObject({
        status: 'processing',
        payment_result: { payment_status: 'success' },
      });
      const order = await adminApi.orders.get(result.order_id);
      expect(toCents(order.total)).toBe(announced.total);
      expect(toCents(order.total_tax)).toBe(announced.vat);
      expect(order.transaction_id).toMatch(/^sandbox_ch_/);
      expect(order.line_items).toMatchObject([{ product_id: product.id, quantity: 3 }]);
      expect((await shopper.getCart()).items).toEqual([]);
    },
  );

  for (const { outcome, card, message } of [
    { outcome: 'declined card', card: cards.declined, message: /declined/ },
    {
      outcome: 'provider outage',
      card: cards.providerUnavailable,
      message: /temporarily unavailable/,
    },
    { outcome: 'malformed card number', card: cards.invalid, message: /invalid/ },
  ]) {
    test(
      `a ${outcome} charges nothing and keeps the cart`,
      { tag: ['@critical', '@negative'] },
      async ({ adminApi, data, newShopper }) => {
        const product = await data.product({ stock_quantity: 10 });
        const shopper = await newShopper();
        await shopper.addItem(product.id, 2);

        await expect(
          shopper.checkout({
            email: uniqueEmail(),
            shipping: data.address(),
            payment: byCard(card),
          }),
        ).rejects.toMatchObject({ status: 400, message: expect.stringMatching(message) });

        expect((await shopper.getCart()).items_count).toBe(2);
        expect((await adminApi.products.get(product.id)).stock_quantity).toBe(10);
        const { items } = await adminApi.orders.list({ product: product.id });
        expect(items.filter((order) => order.date_paid !== null)).toEqual([]);
      },
    );
  }

  test(
    'a bank transfer waits for the money and reserves the goods',
    { tag: '@R07' },
    async ({ adminApi, data, newShopper }) => {
      const product = await data.product({ stock_quantity: 10 });
      const shopper = await newShopper();
      await shopper.addItem(product.id, 4);

      const { order_id } = await shopper.checkout({
        email: uniqueEmail(),
        shipping: data.address(),
        payment: { method: 'bacs' },
      });

      expect(await adminApi.orders.get(order_id)).toMatchObject({
        status: 'on-hold',
        date_paid: null,
      });
      expect((await adminApi.products.get(product.id)).stock_quantity).toBe(6);
    },
  );

  test('an empty cart cannot be ordered', { tag: '@negative' }, async ({ data, newShopper }) => {
    const shopper = await newShopper();

    await expect(
      shopper.checkout({
        email: uniqueEmail(),
        shipping: data.address(),
        payment: byCard(cards.approved),
      }),
    ).rejects.toMatchObject({ status: 409, code: 'woocommerce_rest_cart_empty' });
  });

  for (const { field, overrides, email } of [
    { field: 'e-mail', overrides: {}, email: 'not-an-email' },
    { field: 'postcode', overrides: { postcode: 'ABC' }, email: undefined },
    { field: 'city', overrides: { city: '' }, email: undefined },
    { field: 'country without delivery', overrides: { country: 'NL' }, email: undefined },
  ] as const) {
    test(
      `an order with an invalid ${field} is refused`,
      { tag: '@negative' },
      async ({ adminApi, data, newShopper }) => {
        const product = await data.product();
        const shopper = await newShopper();
        await shopper.addItem(product.id);

        await expect(
          shopper.checkout({
            email: email ?? uniqueEmail(),
            shipping: data.address(overrides),
            payment: byCard(cards.approved),
          }),
        ).rejects.toMatchObject({ status: 400 });

        expect((await adminApi.products.get(product.id)).stock_quantity).toBe(50);
      },
    );
  }

  test(
    'a guest order is only readable with its key and e-mail',
    { tag: ['@critical', '@negative', '@R05'] },
    async ({ data, newShopper }) => {
      const product = await data.product();
      const owner = await newShopper();
      const email = uniqueEmail();
      await owner.addItem(product.id);
      const { order_id, order_key } = await owner.checkout({
        email,
        shipping: data.address(),
        payment: byCard(cards.approved),
      });
      const stranger = await newShopper();

      await expect(stranger.lookUpOrder(order_id, 'wc_order_guess', email)).rejects.toMatchObject({
        status: 401,
      });
      await expect(
        stranger.lookUpOrder(order_id, order_key, 'someone-else@example.test'),
      ).rejects.toMatchObject({ status: 401 });
      expect(await owner.lookUpOrder(order_id, order_key, email)).toMatchObject({ id: order_id });
    },
  );
});
