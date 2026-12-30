import { deliveryMethods, summarize } from '../../src/api/cart-summary.ts';
import { expect, test } from '../../src/fixtures/index.ts';

/**
 * Expected amounts are literals worked out from the shop's rules, never recomputed by the test:
 * - catalogue prices include French VAT (20 %, or 5.5 % at the reduced rate);
 * - abroad the net price is constant and the VAT of the destination applies;
 * - delivery is entered net: 5.00 / 12.50 in France, 10.00 in Germany and Belgium.
 */
test.describe('Pricing, VAT and delivery', { tag: ['@api', '@critical', '@R02'] }, () => {
  // 3 x 34.50 incl. French VAT = 103.50, that is 86.25 net.
  const destinations = [
    { country: 'FR', items: 10350, delivery: 600, vat: 1825, total: 10950 },
    { country: 'DE', items: 10264, delivery: 1190, vat: 1829, total: 11454 },
    { country: 'BE', items: 10436, delivery: 1210, vat: 2021, total: 11646 },
  ] as const;

  for (const { country, ...expected } of destinations) {
    test(`standard VAT rate, delivered to ${country}`, async ({ data, newShopper }) => {
      const product = await data.product({ regular_price: '34.50' });
      const shopper = await newShopper();
      await shopper.addItem(product.id, 3);

      const cart = await shopper.shipTo(data.address({ country }));

      expect(summarize(cart)).toEqual(expected);
    });
  }

  test('reduced VAT rate also applies to the delivery of a reduced-rate cart', async ({
    data,
    newShopper,
  }) => {
    const book = await data.product({ regular_price: '21.10', tax_class: 'reduced-rate' });
    const shopper = await newShopper();
    await shopper.addItem(book.id);

    const cart = await shopper.shipTo(data.address());

    // 21.10 = 20.00 + 1.10; delivery 5.00 + 0.28.
    expect(summarize(cart)).toEqual({ items: 2110, delivery: 528, vat: 138, total: 2638 });
  });

  test('a mixed cart taxes each line at its own rate', async ({ data, newShopper }) => {
    const book = await data.product({ regular_price: '21.10', tax_class: 'reduced-rate' });
    const lamp = await data.product({ regular_price: '24.00' });
    const shopper = await newShopper();
    await shopper.addItem(book.id);
    await shopper.addItem(lamp.id);

    const cart = await shopper.shipTo(data.address());

    // VAT: 1.10 (book) + 4.00 (lamp) + 1.00 (delivery at the standard rate).
    expect(summarize(cart)).toEqual({ items: 4510, delivery: 600, vat: 610, total: 5110 });
  });

  test('rounding never changes the displayed price', async ({ data, newShopper }) => {
    const product = await data.product({ regular_price: '19.99' });
    const shopper = await newShopper();

    const cart = await shopper.addItem(product.id, 3);

    // The net amount is 49.975: an early rounding would yield 59.96 or 59.98.
    expect(cart.totals.total_items + cart.totals.total_items_tax).toBe(5997);
  });

  for (const { price, offered } of [
    { price: '99.99', offered: false },
    { price: '100.00', offered: true },
  ]) {
    test(`free delivery is ${offered ? 'offered' : 'not offered'} at ${price}`, async ({
      data,
      newShopper,
    }) => {
      const product = await data.product({ regular_price: price });
      const shopper = await newShopper();
      await shopper.addItem(product.id);

      const cart = await shopper.shipTo(data.address());

      expect(deliveryMethods(cart).includes('Free delivery')).toBe(offered);
    });
  }

  test('choosing express delivery updates the total', async ({ data, newShopper }) => {
    const product = await data.product({ regular_price: '34.50' });
    const shopper = await newShopper();
    const before = await shopper.addItem(product.id);
    const express = before.shipping_rates[0]?.shipping_rates.find(
      (rate) => rate.name === 'Express delivery',
    );

    const cart = await shopper.selectShippingRate(express?.rate_id ?? '');

    expect(summarize(cart)).toEqual({ items: 3450, delivery: 1500, vat: 825, total: 4950 });
  });

  test(
    'no delivery method is offered outside the served countries',
    { tag: '@negative' },
    async ({ data, newShopper }) => {
      const product = await data.product();
      const shopper = await newShopper();
      await shopper.addItem(product.id);

      const cart = await shopper.shipTo(data.address({ country: 'NL' }));

      expect(deliveryMethods(cart)).toEqual([]);
    },
  );
});
