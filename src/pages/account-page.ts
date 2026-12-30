import type { Locator, Page } from '@playwright/test';

interface Credentials {
  email: string;
  password: string;
}

type Section = 'Orders' | 'Addresses' | 'Account details' | 'Log out';

/** "My account": sign-in, registration and the signed-in customer area. */
export class AccountPage {
  readonly error: Locator;
  readonly confirmation: Locator;
  readonly navigation: Locator;
  readonly loginButton: Locator;
  readonly registerButton: Locator;
  readonly registrationEmail: Locator;
  readonly registrationPassword: Locator;
  readonly orderRows: Locator;
  /** The final amount on an order's detail page. */
  readonly orderTotal: Locator;
  private readonly page: Page;
  private readonly loginForm: Locator;

  constructor(page: Page) {
    this.page = page;
    // Theme hooks documented by WooCommerce. The alert role alone also matches the password meter.
    this.error = page.locator('.woocommerce-error');
    this.confirmation = page.locator('.woocommerce-message, .woocommerce-info');
    this.navigation = page.getByRole('navigation', { name: 'Account pages' });
    this.loginButton = page.getByRole('button', { name: 'Log in' });
    this.registerButton = page.getByRole('button', { name: 'Register' });
    // Both forms expose the same "Password" label: they are told apart by their submit button.
    this.loginForm = page.locator('form').filter({ has: this.loginButton });
    const registrationForm = page.locator('form').filter({ has: this.registerButton });
    this.registrationEmail = registrationForm.getByRole('textbox', { name: 'Email address' });
    this.registrationPassword = registrationForm.getByRole('textbox', { name: 'Password' });
    this.orderTotal = page.getByRole('row', { name: /^Total:/ });
    this.orderRows = page
      .getByRole('row')
      .filter({ has: page.getByRole('link', { name: /^View order/ }) });
  }

  async open(path = ''): Promise<void> {
    await this.page.goto(`/my-account/${path}`);
  }

  async logIn({ email, password }: Credentials): Promise<void> {
    await this.loginForm.getByRole('textbox', { name: 'Username or email address' }).fill(email);
    await this.loginForm.getByRole('textbox', { name: 'Password' }).fill(password);
    await this.loginButton.click();
  }

  async register({ email, password }: Credentials): Promise<void> {
    await this.registrationEmail.fill(email);
    await this.registrationPassword.fill(password);
    // The strength meter appears when the field loses focus and pushes the button down, which
    // would swallow a click already under way: leave the field first.
    await this.registrationPassword.blur();
    await this.registerButton.click();
  }

  async goTo(section: Section): Promise<void> {
    await this.navigation.getByRole('link', { name: section }).click();
  }

  orderRow(id: number): Locator {
    return this.orderRows.filter({ hasText: `#${id}` });
  }

  field(name: string): Locator {
    return this.page.getByRole('main').getByRole('textbox', { name, exact: true });
  }

  async submit(button: 'Save address' | 'Save changes' | 'Reset password' | 'Save'): Promise<void> {
    await this.page.getByRole('button', { name: button, exact: true }).click();
  }
}
