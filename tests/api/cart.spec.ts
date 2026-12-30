import { headlamp, jacket, soldOutTent } from '../../src/data/reference-catalog.ts';
import { expect, test } from '../../src/fixtures/index.ts';

test.describe('Cart API', { tag: ['@api', '@R06'] }, () => {
  test('adding the same product twice merges the lines', async ({ data, newShopper }) => {
    const product = await data.product();
    const shopper = await newShopper();

    await shopper.addItem(product.id, 2);
    const cart = await shopper.addItem(product.id, 3);

    expect(cart.items).toHaveLength(1);
    expect(cart.items[0]).toMatchObject({ id: product.id, quantity: 5 });
  });

  test('quantity can be updated, and the line removed', async ({ data, newShopper }) => {
    const product = await data.product({ regular_price: '12.00' });
    const shopper = await newShopper();
    const key = (await shopper.addItem(product.id)).items[0]?.key ?? '';

    const updated = await shopper.updateItem(key, 4);
    expect(updated.items_count).toBe(4);
    expect(updated.totals.total_items + updated.totals.total_items_tax).toBe(4800);

    const emptied = await shopper.removeItem(key);
    expect(emptied.items).toEqual([]);
    expect(emptied.totals.total_price).toBe(0);
  });

  test(
    'guest sessions do not see each other',
    { tag: ['@critical', '@R05'] },
    async ({ data, newShopper }) => {
      const product = await data.product();
      const [first, second] = await Promise.all([newShopper(), newShopper()]);

      await first.addItem(product.id);

      expect((await first.getCart()).items_count).toBe(1);
      expect((await second.getCart()).items_count).toBe(0);
    },
  );

  test('an unknown line cannot be updated', { tag: '@negative' }, async ({ newShopper }) => {
    const shopper = await newShopper();

    await expect(shopper.updateItem('0'.repeat(32), 2)).rejects.toMatchObject({
      status: 409,
      code: 'woocommerce_rest_cart_invalid_key',
    });
  });
});

test.describe('Cart stock limits', { tag: ['@api', '@R01'] }, () => {
  const stock = 5;

  test(`the whole stock can be added (${stock} of ${stock})`, async ({ data, newShopper }) => {
    const { id } = await data.product({ stock_quantity: stock });
    const shopper = await newShopper();

    expect((await shopper.addItem(id, stock)).items_count).toBe(stock);
  });

  test(
    `one more than the stock is refused (${stock + 1} of ${stock})`,
    { tag: '@negative' },
    async ({ data, newShopper }) => {
      const { id } = await data.product({ stock_quantity: stock });
      const shopper = await newShopper();

      await expect(shopper.addItem(id, stock + 1)).rejects.toMatchObject({
        status: 400,
        code: 'woocommerce_rest_product_partially_out_of_stock',
      });
      expect((await shopper.getCart()).items_count).toBe(0);
    },
  );

  test(
    'the limit applies to the cumulated quantity',
    { tag: '@negative' },
    async ({ data, newShopper }) => {
      const { id } = await data.product({ stock_quantity: stock });
      const shopper = await newShopper();
      await shopper.addItem(id, stock);

      await expect(shopper.addItem(id, 1)).rejects.toMatchObject({ status: 400 });
      expect((await shopper.getCart()).items_count).toBe(stock);
    },
  );

  test('a sold-out product cannot be added', { tag: '@negative' }, async ({ newShopper }) => {
    const shopper = await newShopper();
    const tent = (await shopper.searchProducts({ sku: soldOutTent.sku })).items[0];

    await expect(shopper.addItem(tent?.id ?? 0)).rejects.toMatchObject({
      status: 400,
      code: 'woocommerce_rest_product_out_of_stock',
    });
  });

  test(
    'a sold-out variation is refused while its siblings sell',
    { tag: '@negative' },
    async ({ newShopper }) => {
      const shopper = await newShopper();
      const parent = (await shopper.searchProducts({ sku: jacket.sku })).items[0];
      const variation = (color: string, size: string) => [
        { attribute: 'Color', value: color },
        { attribute: 'Size', value: size },
      ];

      await expect(
        shopper.addItem(parent?.id ?? 0, 1, variation('red', 'large')),
      ).rejects.toMatchObject({ status: 400, code: 'woocommerce_rest_product_out_of_stock' });
      const cart = await shopper.addItem(parent?.id ?? 0, 1, variation('blue', 'large'));
      expect(cart.totals.total_items + cart.totals.total_items_tax).toBe(jacket.largePrice);
    },
  );

  test(
    'a product sold individually is limited to one',
    { tag: '@negative' },
    async ({ data, newShopper }) => {
      const { id } = await data.product({ sold_individually: true });
      const shopper = await newShopper();
      await shopper.addItem(id);

      await expect(shopper.addItem(id)).rejects.toMatchObject({ status: 400 });
      expect((await shopper.getCart()).items_count).toBe(1);
    },
  );

  test('having it in the cart does not hold the stock', async ({ data, newShopper }) => {
    const { id } = await data.product({ stock_quantity: 1 });
    const [first, second] = await Promise.all([newShopper(), newShopper()]);

    await first.addItem(id);

    expect((await second.addItem(id)).items_count).toBe(1);
  });

  test('reference prices match the catalogue', async ({ newShopper }) => {
    const shopper = await newShopper();
    const lamp = (await shopper.searchProducts({ sku: headlamp.sku })).items[0];

    const cart = await shopper.addItem(lamp?.id ?? 0, 2);

    expect(cart.totals.total_items + cart.totals.total_items_tax).toBe(2 * headlamp.price);
  });
});
