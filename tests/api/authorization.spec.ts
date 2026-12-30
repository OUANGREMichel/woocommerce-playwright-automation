import { AdminApi } from '../../src/api/admin-api.ts';
import { send } from '../../src/api/http.ts';
import { basicAuth, expect, test } from '../../src/fixtures/index.ts';
import { uniqueId } from '../../src/data/test-data.ts';
import { env } from '../../src/support/env.ts';

const protectedResources = ['orders', 'customers', 'coupons', 'products', 'taxes'];

test.describe('Back-office API authorization', { tag: ['@api', '@R05'] }, () => {
  for (const resource of protectedResources) {
    test(
      `anonymous access to ${resource} is refused`,
      { tag: ['@critical', '@negative'] },
      async ({ anonymous }) => {
        await expect(send(anonymous, 'GET', `/wp-json/wc/v3/${resource}`)).rejects.toMatchObject({
          status: 401,
          code: 'woocommerce_rest_cannot_view',
        });
      },
    );
  }

  test('wrong credentials are refused', { tag: '@negative' }, async ({ playwright }) => {
    const context = await playwright.request.newContext({
      baseURL: env.BASE_URL,
      extraHTTPHeaders: basicAuth(env.ADMIN_USER, 'not-the-password'),
    });
    await expect(new AdminApi(context).orders.list({})).rejects.toMatchObject({ status: 401 });
    await context.dispose();
  });

  test(
    'a customer account has no back-office rights, even with valid API credentials',
    { tag: ['@critical', '@negative'] },
    async ({ adminContext, data, playwright }) => {
      const customer = await data.customer();
      const { password } = (await (
        await send(
          adminContext,
          'POST',
          `/wp-json/wp/v2/users/${customer.id}/application-passwords`,
          {
            body: { name: `test ${uniqueId()}` },
          },
        )
      ).json()) as { password: string };
      const context = await playwright.request.newContext({
        baseURL: env.BASE_URL,
        extraHTTPHeaders: basicAuth(customer.email, password),
      });
      const customerApi = new AdminApi(context);

      await expect(customerApi.orders.list({})).rejects.toMatchObject({ status: 403 });
      await expect(customerApi.customers.findByEmail(customer.email)).rejects.toMatchObject({
        status: 403,
      });
      await expect(
        customerApi.coupons.create({ code: 'x', discount_type: 'percent', amount: '100' }),
      ).rejects.toMatchObject({ status: 403 });
      await context.dispose();
    },
  );

  test('a shop manager can run the shop', async ({ managerApi, data }) => {
    const product = await data.product();

    await managerApi.products.update(product.id, { regular_price: '31.00' });

    expect((await managerApi.products.get(product.id)).price).toBe('31.00');
    expect((await managerApi.orders.list({ product: product.id })).items).toEqual([]);
  });

  test(
    'a shop manager cannot delete an administrator',
    { tag: '@negative' },
    async ({ adminApi, managerApi }) => {
      const { items } = await adminApi.customers.findByEmail('admin@store.test');
      const administrator = items[0];
      expect(administrator?.role).toBe('administrator');

      await expect(managerApi.customers.delete(administrator?.id ?? 0)).rejects.toMatchObject({
        status: 403,
      });
    },
  );
});
