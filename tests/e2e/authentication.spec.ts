import { strongPassword, uniqueEmail } from '../../src/data/test-data.ts';
import { expect, test } from '../../src/fixtures/index.ts';

test.describe('Registration', { tag: ['@e2e', '@R05'] }, () => {
  test(
    'a visitor creates an account and is signed in',
    { tag: ['@critical', '@smoke'] },
    async ({ accountPage, adminApi, data }) => {
      const email = uniqueEmail();
      data.deleteCustomerAfterTest(email);

      await accountPage.open();
      await accountPage.register({ email, password: strongPassword() });

      await expect(accountPage.navigation).toBeVisible();
      const { items } = await adminApi.customers.findByEmail(email);
      expect(items).toMatchObject([{ email, role: 'customer' }]);
    },
  );

  test(
    'an address already registered is refused',
    { tag: '@negative' },
    async ({ accountPage, data }) => {
      const { email } = await data.customer();

      await accountPage.open();
      await accountPage.register({ email, password: strongPassword() });

      await expect(accountPage.error).toContainText('An account is already registered');
      await expect(accountPage.navigation).toBeHidden();
    },
  );

  test(
    'a weak password cannot be submitted',
    { tag: '@negative' },
    async ({ accountPage, page }) => {
      await accountPage.open();
      // The strength estimator loads after the page and stays silent until then.
      await page.waitForFunction(() => 'zxcvbn' in window);
      await accountPage.registrationEmail.fill(uniqueEmail());
      await accountPage.registrationPassword.pressSequentially('abc');

      await expect(page.getByText(/Very weak/)).toBeVisible();
      await expect(accountPage.registerButton).toBeDisabled();
    },
  );
});

test.describe('Sign-in and session', { tag: ['@e2e', '@R05'] }, () => {
  test(
    'a customer signs in, then out',
    { tag: ['@critical', '@smoke'] },
    async ({ accountPage, data }) => {
      const customer = await data.customer();
      await accountPage.open();

      await accountPage.logIn(customer);
      await expect(accountPage.navigation).toBeVisible();

      await accountPage.goTo('Log out');
      await expect(accountPage.loginButton).toBeVisible();
      await accountPage.open('orders/');
      await expect(accountPage.loginButton).toBeVisible();
    },
  );

  test('a wrong password is refused', { tag: '@negative' }, async ({ accountPage, data }) => {
    const { email } = await data.customer();
    await accountPage.open();

    await accountPage.logIn({ email, password: 'wrong-password' });

    await expect(accountPage.error).toContainText('incorrect');
    await expect(accountPage.loginButton).toBeVisible();
  });

  test('an unknown account is refused', { tag: '@negative' }, async ({ accountPage }) => {
    await accountPage.open();

    await accountPage.logIn({ email: uniqueEmail(), password: strongPassword() });

    await expect(accountPage.error).toBeVisible();
    await expect(accountPage.navigation).toBeHidden();
  });

  test('the session is shared by a new tab', async ({ context, customer, page }) => {
    await page.goto('/my-account/');
    const newTab = await context.newPage();

    await newTab.goto('/my-account/edit-account/');

    await expect(newTab.getByRole('textbox', { name: 'Email address' })).toHaveValue(
      customer.email,
    );
  });

  test(
    'an expired session leads back to the login form',
    { tag: '@negative' },
    async ({ accountPage, context, customer }) => {
      await accountPage.open('edit-account/');
      await expect(accountPage.field('Email address')).toHaveValue(customer.email);

      await context.clearCookies({ name: /^wordpress_logged_in/ });
      await accountPage.open('edit-account/');

      await expect(accountPage.loginButton).toBeVisible();
    },
  );
});
