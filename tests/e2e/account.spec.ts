import { strongPassword } from '../../src/data/test-data.ts';
import { expect, test } from '../../src/fixtures/index.ts';

test.describe('Customer area', { tag: ['@e2e', '@R05'] }, () => {
  test('profile changes are saved', async ({ accountPage, adminApi, customer }) => {
    await accountPage.open('edit-account/');
    await accountPage.field('First name').fill('Ada');
    await accountPage.field('Last name').fill('Lovelace');
    await accountPage.submit('Save changes');

    await expect(accountPage.confirmation).toContainText('Account details changed successfully');
    expect(await adminApi.customers.get(customer.id)).toMatchObject({
      first_name: 'Ada',
      last_name: 'Lovelace',
    });
  });

  test('the password can be changed, and the old one stops working', async ({
    accountPage,
    customer,
  }) => {
    const password = strongPassword();
    await accountPage.open('edit-account/');
    await accountPage
      .field('Current password (leave blank to leave unchanged)')
      .fill(customer.password);
    await accountPage.field('New password (leave blank to leave unchanged)').fill(password);
    await accountPage.field('Confirm new password').fill(password);
    await accountPage.submit('Save changes');
    await expect(accountPage.confirmation).toBeVisible();
    await accountPage.goTo('Log out');

    await accountPage.logIn(customer);
    await expect(accountPage.error).toContainText('incorrect');

    await accountPage.logIn({ email: customer.email, password });
    await expect(accountPage.navigation).toBeVisible();
  });

  test('a new delivery address is offered at checkout', async ({
    accountPage,
    checkoutPage,
    customer,
    data,
    session,
  }) => {
    const product = await data.product();
    const street = `7 Quai ${customer.address.last_name}`;
    await accountPage.open('edit-address/shipping/');
    await accountPage.field('Street address').fill(street);
    await accountPage.submit('Save address');
    await expect(accountPage.confirmation).toContainText('Address changed successfully');

    await session.addItem(product.id);
    await checkoutPage.open();

    await expect(checkoutPage.shippingAddress).toContainText(street);
  });

  test(
    'an address with an invalid postcode is refused',
    { tag: '@negative' },
    async ({ accountPage, customer }) => {
      await accountPage.open('edit-address/shipping/');
      await accountPage.field('Postcode / ZIP').fill('ABC');
      await accountPage.submit('Save address');

      await expect(accountPage.error).toContainText('Please enter a valid postcode');
      await accountPage.open('edit-address/shipping/');
      await expect(accountPage.field('Postcode / ZIP')).toHaveValue(customer.address.postcode);
    },
  );
});

test.describe('Order history', { tag: ['@e2e', '@R07'] }, () => {
  test('lists the orders of the customer with status and total', async ({
    accountPage,
    customer,
    data,
  }) => {
    const product = await data.product({ regular_price: '20.00' });
    const lines = { customer_id: customer.id, billing: customer.address };
    const paid = await data.order({
      ...lines,
      set_paid: true,
      line_items: [{ product_id: product.id, quantity: 2 }],
    });
    const waiting = await data.order({
      ...lines,
      status: 'on-hold',
      line_items: [{ product_id: product.id, quantity: 1 }],
    });

    await accountPage.open('orders/');

    await expect(accountPage.orderRows).toHaveCount(2);
    await expect(accountPage.orderRow(paid.id)).toContainText('Processing');
    await expect(accountPage.orderRow(paid.id)).toContainText('€40.00 for 2 items');
    await expect(accountPage.orderRow(waiting.id)).toContainText('On hold');
  });

  test('an unpaid order can be cancelled by its owner', async ({
    accountPage,
    adminApi,
    customer,
    data,
  }) => {
    const product = await data.product();
    const order = await data.order({
      customer_id: customer.id,
      status: 'pending',
      billing: customer.address,
      line_items: [{ product_id: product.id, quantity: 1 }],
    });
    await accountPage.open('orders/');

    await accountPage
      .orderRow(order.id)
      .getByRole('link', { name: /^Cancel/ })
      .click();

    await expect(accountPage.confirmation).toContainText('Your order was cancelled');
    expect((await adminApi.orders.get(order.id)).status).toBe('cancelled');
  });

  test(
    'a paid order cannot be cancelled by its owner',
    { tag: '@negative' },
    async ({ accountPage, customer, data }) => {
      const product = await data.product();
      const order = await data.order({
        customer_id: customer.id,
        set_paid: true,
        billing: customer.address,
        line_items: [{ product_id: product.id, quantity: 1 }],
      });

      await accountPage.open('orders/');

      const actions = accountPage.orderRow(order.id).getByRole('link');
      await expect(actions.filter({ hasText: 'View' })).toBeVisible();
      await expect(actions.filter({ hasText: 'Cancel' })).toHaveCount(0);
    },
  );
});
