import type { Page } from '@playwright/test';
import { cards } from '../../src/data/cards.ts';
import { expect, test } from '../../src/fixtures/index.ts';

/**
 * Front-end behaviour when the backend misbehaves. Responses are mocked at the browser's
 * network layer; the real payment refusals are covered without mocks in tests/integration.
 */
const checkoutEndpoint = /\/wp-json\/wc\/store\/v1\/checkout(\?|$)/;
const updateItemEndpoint = /\/wp-json\/wc\/store\/v1\/cart\/update-item/;

async function failOnce(page: Page, url: RegExp, status: number, body: object): Promise<void> {
  await page.route(url, (route) => route.fulfill({ status, json: body }), { times: 1 });
}

test.describe('Backend failures during the checkout', { tag: ['@mocked', '@R03'] }, () => {
  for (const { status, body, message } of [
    {
      status: 503,
      body: { code: 'service_unavailable', message: 'Service temporarily unavailable.' },
      message: 'Service temporarily unavailable.',
    },
    {
      status: 500,
      body: { code: 'internal_server_error', message: 'There has been a critical error.' },
      message: 'There has been a critical error.',
    },
  ]) {
    test(
      `HTTP ${status}: the shopper is told, and can retry with the same form`,
      { tag: '@negative' },
      async ({ checkoutPage, customer, data, db, orderReceivedPage, page, session }) => {
        const product = await data.product();
        await session.addItem(product.id);
        await checkoutPage.open();
        await checkoutPage.payByCard(cards.approved);
        await failOnce(page, checkoutEndpoint, status, body);

        await checkoutPage.placeOrder();
        await expect(checkoutPage.notice).toContainText(message);
        await expect(checkoutPage.cardNumber).toHaveValue(cards.approved);
        await checkoutPage.placeOrder();

        await orderReceivedPage.expectConfirmed();
        expect(await db.orderStatuses(customer.email)).toEqual(['wc-processing']);
      },
    );
  }

  test(
    'connection lost while paying: nothing is ordered, and a retry succeeds',
    { tag: '@negative' },
    async ({ checkoutPage, context, customer, data, db, orderReceivedPage, session }) => {
      const product = await data.product();
      await session.addItem(product.id);
      await checkoutPage.open();
      await checkoutPage.payByCard(cards.approved);

      await context.setOffline(true);
      await checkoutPage.placeOrder();
      await expect(checkoutPage.notice).toBeVisible();
      expect(await db.orderStatuses(customer.email)).not.toContain('wc-processing');
      await context.setOffline(false);
      await checkoutPage.placeOrder();

      await orderReceivedPage.expectConfirmed();
      expect(await db.orderStatuses(customer.email)).toEqual(['wc-processing']);
    },
  );

  test('a slow answer keeps the button locked against a second click', async ({
    checkoutPage,
    customer,
    data,
    db,
    orderReceivedPage,
    page,
    session,
  }) => {
    const product = await data.product();
    await session.addItem(product.id);
    await checkoutPage.open();
    await checkoutPage.payByCard(cards.approved);
    const { promise: released, resolve: release } = Promise.withResolvers<true>();
    await page.route(checkoutEndpoint, async (route) => {
      await released;
      await route.continue();
    });

    await checkoutPage.placeOrder();
    await expect(
      page
        .getByRole('main')
        .locator('button[type="button"].wc-block-components-checkout-place-order-button'),
    ).toBeDisabled();
    release(true);

    await orderReceivedPage.expectConfirmed();
    expect(await db.orderStatuses(customer.email)).toEqual(['wc-processing']);
  });
});

test.describe('Backend failures in the cart', { tag: ['@mocked', '@R06'] }, () => {
  test(
    'a failed quantity update does not show a price that was never saved',
    { tag: '@negative' },
    async ({ cartPage, data, page, session }) => {
      const product = await data.product({ regular_price: '15.00' });
      await session.addItem(product.id);
      await cartPage.open();
      await cartPage.totals.expectTotals({ subtotal: 1500, total: 2100 });
      await failOnce(page, updateItemEndpoint, 500, {
        code: 'internal_server_error',
        message: 'Update failed.',
      });

      await cartPage.increaseButton(product.name).click();

      await expect(cartPage.notice).toContainText('Update failed.');
      await expect(cartPage.quantity(product.name)).toHaveValue('1');
      await cartPage.totals.expectTotals({ subtotal: 1500, total: 2100 });
      expect((await session.getCart()).items_count).toBe(1);
    },
  );

  test('a cart emptied elsewhere is shown as empty', async ({ cartPage, data, page, session }) => {
    const product = await data.product();
    const cart = await session.addItem(product.id);
    await cartPage.open();
    await expect(cartPage.items).toHaveCount(1);

    await session.removeItem(cart.items[0]?.key ?? '');
    await page.reload();

    await expect(cartPage.emptyMessage).toBeVisible();
  });
});
