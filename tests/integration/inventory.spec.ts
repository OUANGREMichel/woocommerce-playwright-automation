import { ApiError } from '../../src/api/http.ts';
import { cards } from '../../src/data/cards.ts';
import { required, uniqueEmail } from '../../src/data/test-data.ts';
import { expect, test } from '../../src/fixtures/index.ts';
import { CheckoutPage } from '../../src/pages/checkout-page.ts';
import { StorefrontApi } from '../../src/api/storefront-api.ts';
import { signIn } from '../../src/support/sign-in.ts';

const approved = { method: 'sandbox_card', card: cards.approved } as const;

test.describe('Stock under concurrency', { tag: ['@integration', '@critical', '@R01'] }, () => {
  test('two customers pay for the last unit at the same time: one gets it', async ({
    adminApi,
    browser,
    data,
    db,
  }) => {
    const product = await data.product({ stock_quantity: 1 });

    const shoppers = await test.step('two customers are ready to pay in two browsers', () =>
      Promise.all(
        [0, 1].map(async () => {
          const customer = await data.customer();
          const context = await browser.newContext();
          await signIn(context, customer);
          await new StorefrontApi(context.request).addItem(product.id);
          const page = await context.newPage();
          const checkout = new CheckoutPage(page);
          await checkout.open();
          await checkout.payByCard(cards.approved);
          return { context, checkout };
        }),
      ));

    const outcomes = await test.step('both place their order', () =>
      Promise.all(shoppers.map(({ checkout }) => checkout.placeOrderForStatus())));

    // WooCommerce refuses with 403 when both reserve the unit at once, and with 409 when the other
    // order was completed just before.
    const refusals = outcomes.filter((status) => status !== 200);
    expect(refusals, `answers: ${outcomes.join(', ')}`).toHaveLength(1);
    expect([403, 409]).toContain(refusals[0]);
    const loser = required(
      shoppers[outcomes.findIndex((status) => status !== 200)],
      'refused shopper',
    );
    await expect(loser.checkout.notice).toContainText(/not enough|out of stock/i);
    expect((await adminApi.products.get(product.id)).stock_quantity).toBe(0);
    const { items } = await adminApi.orders.list({ product: product.id, status: 'processing' });
    expect(items).toHaveLength(1);
    expect(await db.heldStock(product.id)).toBe(0);
    await Promise.all(shoppers.map(({ context }) => context.close()));
  });

  test('a burst of 8 buyers for 3 units never oversells', async ({
    adminApi,
    data,
    db,
    newShopper,
  }) => {
    const product = await data.product({ stock_quantity: 3 });
    const shoppers = await Promise.all(
      Array.from({ length: 8 }, async () => {
        const shopper = await newShopper();
        await shopper.addItem(product.id);
        return shopper;
      }),
    );

    const results = await Promise.allSettled(
      shoppers.map((shopper) =>
        shopper.checkout({ email: uniqueEmail(), shipping: data.address(), payment: approved }),
      ),
    );

    const refusals = results.filter((result) => result.status === 'rejected');
    expect(results.length - refusals.length).toBe(3);
    // Refusals must be business answers, not crashes or lock timeouts.
    for (const { reason } of refusals) {
      expect(reason).toBeInstanceOf(ApiError);
      expect((reason as ApiError).status).toBeLessThan(500);
    }
    expect((await adminApi.products.get(product.id)).stock_quantity).toBe(0);
    const paid = await adminApi.orders.list({ product: product.id, status: 'processing' });
    expect(paid.total).toBe(3);
    expect(await db.heldStock(product.id)).toBe(0);
  });

  test('stock reduced after the cart was filled is never oversold', async ({
    adminApi,
    data,
    newShopper,
  }) => {
    const product = await data.product({ regular_price: '20.00', stock_quantity: 5 });
    const shopper = await newShopper();
    await shopper.addItem(product.id, 3);
    await adminApi.products.update(product.id, { stock_quantity: 2 });

    const { order_id } = await shopper.checkout({
      email: uniqueEmail(),
      shipping: data.address(),
      payment: approved,
    });

    // WooCommerce lowers the line to what is left: 2 x 20.00 + 6.00. See DEF-001 for the shopper.
    expect(await adminApi.orders.get(order_id)).toMatchObject({
      total: '46.00',
      line_items: [{ product_id: product.id, quantity: 2 }],
    });
    expect((await adminApi.products.get(product.id)).stock_quantity).toBe(0);
  });

  test('a declined payment puts the unit back on sale', async ({
    adminApi,
    data,
    db,
    newShopper,
  }) => {
    const product = await data.product({ stock_quantity: 1 });
    const [first, second] = await Promise.all([newShopper(), newShopper()]);
    const details = () => ({ email: uniqueEmail(), shipping: data.address() });
    await first.addItem(product.id);
    await second.addItem(product.id);

    await expect(
      first.checkout({ ...details(), payment: { ...approved, card: cards.declined } }),
    ).rejects.toMatchObject({ status: 400 });
    expect(await db.heldStock(product.id)).toBe(0);
    expect((await second.checkout({ ...details(), payment: approved })).status).toBe('processing');

    await expect(first.checkout({ ...details(), payment: approved })).rejects.toMatchObject({
      status: 409,
      code: 'woocommerce_rest_product_out_of_stock',
    });
    expect((await adminApi.products.get(product.id)).stock_quantity).toBe(0);
  });
});
