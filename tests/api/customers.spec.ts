import { strongPassword, uniqueEmail } from '../../src/data/test-data.ts';
import { expect, test } from '../../src/fixtures/index.ts';

test.describe('Customers API', { tag: ['@api', '@R05'] }, () => {
  test('a created customer has the least privileged role', async ({ adminApi, data }) => {
    const { id, email } = await data.customer();

    expect(await adminApi.customers.get(id)).toMatchObject({ email, role: 'customer' });
  });

  test(
    'an e-mail address can only be registered once',
    { tag: '@negative' },
    async ({ adminApi, data }) => {
      const { email } = await data.customer();

      await expect(
        adminApi.customers.create({ email, password: strongPassword() }),
      ).rejects.toMatchObject({ status: 400, code: 'registration-error-email-exists' });
    },
  );

  for (const email of ['', 'no-at-sign', 'space in@example.test']) {
    test(`e-mail "${email}" is rejected`, { tag: '@negative' }, async ({ adminApi }) => {
      await expect(
        adminApi.customers.create({ email, password: strongPassword() }),
      ).rejects.toMatchObject({ status: 400 });
    });
  }

  test('a deleted customer can no longer be read', async ({ adminApi, data }) => {
    const email = uniqueEmail();
    const { id } = await adminApi.customers.create({ email, password: strongPassword() });
    data.deleteCustomerAfterTest(email);

    await adminApi.customers.delete(id);

    await expect(adminApi.customers.get(id)).rejects.toMatchObject({ status: 404 });
  });
});
