import type { NewCoupon } from '../../src/api/admin-api.ts';
import { deliveryMethods, summarize } from '../../src/api/cart-summary.ts';
import { expect, test } from '../../src/fixtures/index.ts';

const rejected = { status: 400, code: 'woocommerce_rest_cart_coupon_error' };

test.describe('Promotion rules', { tag: ['@api', '@R04'] }, () => {
  // Cart: 2 x 30.00 = 60.00, delivery 6.00.
  const discounts: { name: string; rule: Omit<NewCoupon, 'code'>; total: number }[] = [
    { name: '15 % off', rule: { discount_type: 'percent', amount: '15' }, total: 5700 },
    {
      name: '10.00 off the cart',
      rule: { discount_type: 'fixed_cart', amount: '10' },
      total: 5600,
    },
    {
      name: '4.00 off each unit',
      rule: { discount_type: 'fixed_product', amount: '4' },
      total: 5800,
    },
    { name: '100 % off', rule: { discount_type: 'percent', amount: '100' }, total: 600 },
    {
      name: 'a discount above the cart value',
      rule: { discount_type: 'fixed_cart', amount: '500' },
      total: 600,
    },
  ];

  for (const { name, rule, total } of discounts) {
    test(`${name} brings 66.00 to ${(total / 100).toFixed(2)}`, async ({ data, newShopper }) => {
      const product = await data.product({ regular_price: '30.00' });
      const coupon = await data.coupon(rule);
      const shopper = await newShopper();
      await shopper.addItem(product.id, 2);

      const cart = await shopper.applyCoupon(coupon.code);

      expect(summarize(cart)).toMatchObject({ items: 6000, delivery: 600, total });
    });
  }

  for (const { price, accepted } of [
    { price: '49.99', accepted: false },
    { price: '50.00', accepted: true },
  ]) {
    test(`minimum spend of 50.00 ${accepted ? 'accepts' : 'refuses'} ${price}`, async ({
      data,
      newShopper,
    }) => {
      const product = await data.product({ regular_price: price });
      const { code } = await data.coupon({
        discount_type: 'percent',
        amount: '10',
        minimum_amount: '50.00',
      });
      const shopper = await newShopper();
      await shopper.addItem(product.id);

      const outcome = await shopper.applyCoupon(code).then(
        (cart) => cart.coupons.length,
        (error: unknown) => error,
      );

      expect(outcome).toEqual(accepted ? 1 : expect.objectContaining(rejected));
    });
  }

  const refusals: { name: string; rule: Partial<NewCoupon>; reason: RegExp }[] = [
    { name: 'expired', rule: { date_expires: '2020-01-01T00:00:00' }, reason: /expired/ },
    { name: 'above its maximum spend', rule: { maximum_amount: '20.00' }, reason: /maximum spend/ },
  ];
  for (const { name, rule, reason } of refusals) {
    test(
      `a coupon ${name} is refused with its reason`,
      { tag: '@negative' },
      async ({ data, newShopper }) => {
        const product = await data.product({ regular_price: '30.00' });
        const { code } = await data.coupon({ discount_type: 'percent', amount: '10', ...rule });
        const shopper = await newShopper();
        await shopper.addItem(product.id);

        await expect(shopper.applyCoupon(code)).rejects.toMatchObject({
          ...rejected,
          message: expect.stringMatching(reason),
        });
        expect((await shopper.getCart()).coupons).toEqual([]);
      },
    );
  }

  test(
    'a coupon excluding sale items is refused on a discounted product',
    { tag: '@negative' },
    async ({ data, newShopper }) => {
      const product = await data.product({ regular_price: '30.00', sale_price: '20.00' });
      const { code } = await data.coupon({
        discount_type: 'percent',
        amount: '10',
        exclude_sale_items: true,
      });
      const shopper = await newShopper();
      await shopper.addItem(product.id);

      await expect(shopper.applyCoupon(code)).rejects.toMatchObject(rejected);
    },
  );

  test('a product coupon discounts only that product', async ({ data, newShopper }) => {
    const promoted = await data.product({ regular_price: '40.00' });
    const other = await data.product({ regular_price: '30.00' });
    const { code } = await data.coupon({
      discount_type: 'percent',
      amount: '50',
      product_ids: [promoted.id],
    });
    const shopper = await newShopper();
    await shopper.addItem(promoted.id);
    await shopper.addItem(other.id);

    const cart = await shopper.applyCoupon(code);

    expect(summarize(cart)).toMatchObject({ items: 7000, total: 5600 });
  });

  test('an individual-use coupon replaces the others and blocks new ones', async ({
    data,
    newShopper,
  }) => {
    const product = await data.product({ regular_price: '30.00' });
    const first = await data.coupon({ discount_type: 'fixed_cart', amount: '3' });
    const exclusive = await data.coupon({
      discount_type: 'fixed_cart',
      amount: '5',
      individual_use: true,
    });
    const shopper = await newShopper();
    await shopper.addItem(product.id);
    await shopper.applyCoupon(first.code);

    const cart = await shopper.applyCoupon(exclusive.code);

    expect(cart.coupons.map((coupon) => coupon.code)).toEqual([exclusive.code]);
    await expect(shopper.applyCoupon(first.code)).rejects.toMatchObject(rejected);
  });

  test('two combinable coupons add up', async ({ data, newShopper }) => {
    const product = await data.product({ regular_price: '30.00' });
    const first = await data.coupon({ discount_type: 'fixed_cart', amount: '3' });
    const second = await data.coupon({ discount_type: 'fixed_cart', amount: '5' });
    const shopper = await newShopper();
    await shopper.addItem(product.id);

    await shopper.applyCoupon(first.code);
    const cart = await shopper.applyCoupon(second.code);

    expect(summarize(cart).total).toBe(2800);
  });

  test(
    'the same coupon cannot be applied twice',
    { tag: '@negative' },
    async ({ data, newShopper }) => {
      const product = await data.product();
      const { code } = await data.coupon({ discount_type: 'percent', amount: '10' });
      const shopper = await newShopper();
      await shopper.addItem(product.id);
      await shopper.applyCoupon(code);

      await expect(shopper.applyCoupon(code)).rejects.toMatchObject({ status: 400 });
    },
  );

  test('the discount follows the cart, and drops below the minimum spend', async ({
    data,
    newShopper,
  }) => {
    const product = await data.product({ regular_price: '30.00' });
    const { code } = await data.coupon({
      discount_type: 'percent',
      amount: '10',
      minimum_amount: '50.00',
    });
    const shopper = await newShopper();
    const key = (await shopper.addItem(product.id, 2)).items[0]?.key ?? '';
    expect(summarize(await shopper.applyCoupon(code)).total).toBe(6000);

    expect(summarize(await shopper.updateItem(key, 3)).total).toBe(8700);
    const belowMinimum = await shopper.updateItem(key, 1);

    expect(belowMinimum.coupons).toEqual([]);
    expect(summarize(belowMinimum).total).toBe(3600);
  });

  test('removing a coupon restores the full price', async ({ data, newShopper }) => {
    const product = await data.product({ regular_price: '30.00' });
    const { code } = await data.coupon({ discount_type: 'percent', amount: '20' });
    const shopper = await newShopper();
    const before = summarize(await shopper.addItem(product.id));
    await shopper.applyCoupon(code);

    expect(summarize(await shopper.removeCoupon(code))).toEqual(before);
  });

  test(
    'free delivery is judged on the discounted amount',
    { tag: '@R02' },
    async ({ data, newShopper }) => {
      const product = await data.product({ regular_price: '105.00' });
      const { code } = await data.coupon({ discount_type: 'percent', amount: '10' });
      const shopper = await newShopper();
      expect(deliveryMethods(await shopper.addItem(product.id))).toContain('Free delivery');

      const cart = await shopper.applyCoupon(code);

      expect(deliveryMethods(cart)).not.toContain('Free delivery');
    },
  );
});
