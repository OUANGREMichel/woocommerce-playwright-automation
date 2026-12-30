import { StorefrontApi } from '../../src/api/storefront-api.ts';
import { expect, test } from '../../src/fixtures/index.ts';
import { AccountPage } from '../../src/pages/account-page.ts';
import { CartPage } from '../../src/pages/cart-page.ts';
import { required, strongPassword } from '../../src/data/test-data.ts';
import { signIn } from '../../src/support/sign-in.ts';

test.describe('Sessions and accounts', { tag: ['@integration', '@R05'] }, () => {
  test(
    'customers only see their own cart and orders',
    { tag: '@critical' },
    async ({ browser, data }) => {
      const sessions = await Promise.all(
        [1, 2].map(async (quantity) => {
          const customer = await data.customer();
          const product = await data.product();
          const context = await browser.newContext();
          await signIn(context, customer);
          await new StorefrontApi(context.request).addItem(product.id, quantity);
          const order = await data.order({
            customer_id: customer.id,
            set_paid: true,
            billing: customer.address,
            line_items: [{ product_id: product.id, quantity }],
          });
          return { context, order, product, quantity, page: await context.newPage() };
        }),
      );

      for (const [index, { order, page, product, quantity }] of sessions.entries()) {
        const cart = new CartPage(page);
        await cart.open();
        await expect(cart.items).toHaveCount(1);
        await expect(cart.quantity(product.name)).toHaveValue(String(quantity));

        const account = new AccountPage(page);
        await account.open('orders/');
        await expect(account.orderRows).toHaveCount(1);
        await expect(account.orderRow(order.id)).toBeVisible();

        const foreignOrder = sessions[1 - index]?.order.id;
        await account.open(`view-order/${foreignOrder}/`);
        await expect(page.getByText('Invalid order.')).toBeVisible();
      }
      await Promise.all(sessions.map(({ context }) => context.close()));
    },
  );

  test(
    'a guest cart is merged into the saved cart at sign-in',
    { tag: '@R06' },
    async ({ accountPage, browser, cartPage, data, session }) => {
      const customer = await data.customer();
      const saved = await data.product();
      const picked = await data.product();

      await test.step('the customer left a product in the cart on another device', async () => {
        const otherDevice = await browser.newContext();
        await signIn(otherDevice, customer);
        await new StorefrontApi(otherDevice.request).addItem(saved.id, 2);
        await otherDevice.close();
      });

      await session.addItem(picked.id);
      await accountPage.open();
      await accountPage.logIn(customer);
      await expect(accountPage.navigation).toBeVisible();
      await cartPage.open();

      await expect(cartPage.items).toHaveCount(2);
      await expect(cartPage.quantity(saved.name)).toHaveValue('2');
      await expect(cartPage.quantity(picked.name)).toHaveValue('1');
    },
  );

  test('a forgotten password is replaced through the e-mailed link', async ({
    accountPage,
    data,
    mailbox,
    page,
  }) => {
    const customer = await data.customer();
    const password = strongPassword();
    await accountPage.open('lost-password/');
    await accountPage.field('Username or email Required').fill(customer.email);
    await accountPage.submit('Reset password');
    await expect(page.getByText('Password reset email has been sent.')).toBeVisible();

    const email = await mailbox.waitForMessage(customer.email, /reset your password/i);
    const link = /href="([^"]*lost-password[^"]*)"/
      .exec(email.HTML)?.[1]
      ?.replaceAll('&#038;', '&')
      .replaceAll('&amp;', '&');
    await page.goto(required(link, 'reset link in the e-mail'));
    await accountPage.field('New password Required').fill(password);
    await accountPage.field('Re-enter new password Required').fill(password);
    await accountPage.submit('Save');
    await expect(page.getByText('Your password has been reset successfully.')).toBeVisible();

    await accountPage.open();
    await accountPage.logIn({ email: customer.email, password });
    await expect(accountPage.navigation).toBeVisible();
  });

  test(
    'a customer is kept out of the back office',
    { tag: ['@critical', '@negative'] },
    async ({ accountPage, customer, page }) => {
      await page.goto('/wp-admin/');
      await expect(page).toHaveURL(/\/my-account\/$/);
      await expect(accountPage.navigation).toBeVisible();

      const products = await page.goto('/wp-admin/edit.php?post_type=product');
      expect(products?.status()).toBe(403);

      const orders = await page.goto('/wp-admin/admin.php?page=wc-orders');
      expect(orders?.ok(), `orders page served to ${customer.email}`).toBe(false);
      await expect(page.getByRole('table')).toHaveCount(0);
    },
  );
});
