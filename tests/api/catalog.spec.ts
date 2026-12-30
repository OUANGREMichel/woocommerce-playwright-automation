import {
  books,
  discountedBottle,
  headlamp,
  soldOutTent,
} from '../../src/data/reference-catalog.ts';
import { expect, test } from '../../src/fixtures/index.ts';

test.describe('Catalogue API', { tag: ['@api', '@R08'] }, () => {
  test('pagination covers a category exactly once', async ({ newShopper }) => {
    const shopper = await newShopper();
    const query = { category: books.slug, per_page: 5, orderby: 'title', order: 'asc' };

    const pages = await Promise.all(
      [1, 2, 3].map((page) => shopper.searchProducts({ ...query, page })),
    );

    expect(pages.map((page) => page.items.length)).toEqual([5, 5, 4]);
    expect(pages[0]).toMatchObject({ total: books.count, totalPages: 3 });
    const names = pages.flatMap((page) => page.items.map((item) => item.name));
    expect(new Set(names).size).toBe(books.count);
    expect(names).toEqual(names.toSorted());
  });

  for (const perPage of [-1, 101]) {
    test(`page size ${perPage} is out of bounds`, { tag: '@negative' }, async ({ newShopper }) => {
      const shopper = await newShopper();

      await expect(shopper.searchProducts({ per_page: perPage })).rejects.toMatchObject({
        status: 400,
        code: 'rest_invalid_param',
      });
    });
  }

  // Books cost 8.00, 10.00, ... 34.00: bounds are inclusive on both sides.
  for (const { min, max, expected } of [
    { min: 800, max: 800, expected: [800] },
    { min: 801, max: 1000, expected: [1000] },
    { min: 1000, max: 1399, expected: [1000, 1200] },
    { min: 3401, max: 9999, expected: [] },
  ]) {
    test(`price filter ${min}-${max} returns prices [${expected.join(', ')}]`, async ({
      newShopper,
    }) => {
      const shopper = await newShopper();

      const { items } = await shopper.searchProducts({
        category: books.slug,
        min_price: min,
        max_price: max,
        orderby: 'price',
        order: 'asc',
      });

      expect(items.map((item) => item.prices.price)).toEqual(expected);
    });
  }

  test('prices sort numerically, not alphabetically', async ({ newShopper }) => {
    const shopper = await newShopper();

    const { items } = await shopper.searchProducts({
      category: books.slug,
      orderby: 'price',
      order: 'desc',
      per_page: 20,
    });

    const prices = items.map((item) => item.prices.price);
    expect(prices).toHaveLength(books.count);
    expect(prices).toEqual(prices.toSorted((a, b) => b - a));
  });

  test('search matches part of a name, whatever the case', async ({ newShopper }) => {
    const shopper = await newShopper();

    const { items } = await shopper.searchProducts({ search: 'hEADlam' });

    expect(items.map((item) => item.sku)).toEqual([headlamp.sku]);
  });

  test('an unmatched search is an empty page, not an error', async ({ newShopper }) => {
    const shopper = await newShopper();

    expect(await shopper.searchProducts({ search: 'zzqqxx-no-such-product' })).toEqual({
      items: [],
      total: 0,
      totalPages: 0,
    });
  });

  test('sale and stock information is exposed', async ({ newShopper }) => {
    const shopper = await newShopper();
    const find = async (sku: string) => (await shopper.searchProducts({ sku })).items[0];

    expect(await find(discountedBottle.sku)).toMatchObject({
      on_sale: true,
      prices: { regular_price: discountedBottle.regularPrice, price: discountedBottle.price },
    });
    expect(await find(soldOutTent.sku)).toMatchObject({ is_in_stock: false });
  });
});
