import { expect, test } from '../../src/fixtures/index.ts';

test.describe('Products API', { tag: ['@api', '@R09'] }, () => {
  test(
    'a created product is sold on the storefront with the same data',
    { tag: '@smoke' },
    async ({ data, newShopper }) => {
      const product = await data.product({ regular_price: '49.90', sale_price: '39.90' });
      const shopper = await newShopper();

      expect(await shopper.getProduct(product.id)).toMatchObject({
        name: product.name,
        sku: product.sku,
        on_sale: true,
        is_in_stock: true,
        prices: { regular_price: 4990, sale_price: 3990, price: 3990 },
      });
    },
  );

  test('a SKU identifies a single product', { tag: '@negative' }, async ({ adminApi, data }) => {
    const { sku } = await data.product();

    await expect(
      adminApi.products.create({ name: 'Duplicate', sku, regular_price: '1.00' }),
    ).rejects.toMatchObject({ status: 400, code: 'product_invalid_sku' });
  });

  test('an unknown product type is rejected', { tag: '@negative' }, async ({ data }) => {
    await expect(data.product({ type: 'subscription-box' })).rejects.toMatchObject({
      status: 400,
      code: 'rest_invalid_param',
    });
  });

  test('stock status follows the stock quantity', async ({ adminApi, data }) => {
    const { id } = await data.product({ stock_quantity: 1 });

    const emptied = await adminApi.products.update(id, { stock_quantity: 0 });
    expect(emptied.stock_status).toBe('outofstock');

    const refilled = await adminApi.products.update(id, { stock_quantity: 5 });
    expect(refilled.stock_status).toBe('instock');
  });

  test('a deleted product disappears from both APIs', async ({ adminApi, data, newShopper }) => {
    const { id } = await data.product();

    await adminApi.products.delete(id);

    await expect(adminApi.products.get(id)).rejects.toMatchObject({ status: 404 });
    const shopper = await newShopper();
    await expect(shopper.getProduct(id)).rejects.toMatchObject({ status: 404 });
  });

  test(
    'deleting twice reports the product as missing',
    { tag: '@negative' },
    async ({ adminApi, data }) => {
      const { id } = await data.product();
      await adminApi.products.delete(id);

      await expect(adminApi.products.delete(id)).rejects.toMatchObject({ status: 404 });
    },
  );
});
