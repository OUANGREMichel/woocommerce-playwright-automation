import { type Locator, type Page, expect } from '@playwright/test';
import { OrderTotals } from '../components/order-totals.ts';
import { type Address, countryNames } from '../data/addresses.ts';

type DeliveryMethod = 'Standard delivery' | 'Express delivery' | 'Free delivery';

export class CheckoutPage {
  readonly totals: OrderTotals;
  readonly email: Locator;
  readonly cardNumber: Locator;
  readonly placeOrderButton: Locator;
  readonly notice: Locator;
  readonly shippingAddress: Locator;
  readonly billingAddress: Locator;
  readonly shippingOptions: Locator;
  private readonly page: Page;
  private readonly paymentOptions: Locator;

  constructor(page: Page) {
    this.page = page;
    this.totals = new OrderTotals(page);
    this.email = page.getByRole('textbox', { name: 'Email address' });
    this.shippingAddress = page.getByRole('group', { name: 'Shipping address' });
    this.billingAddress = page.getByRole('group', { name: 'Billing address' });
    this.shippingOptions = page.getByRole('group', { name: 'Shipping options' });
    this.paymentOptions = page.getByRole('group', { name: 'Payment options' });
    this.cardNumber = page.getByRole('textbox', { name: 'Card number' });
    this.placeOrderButton = page.getByRole('button', { name: 'Place Order' });
    this.notice = page.getByRole('main').getByRole('alert');
  }

  /** "Place Order" is enabled before the payment methods exist, so they are the ready signal. */
  async open(): Promise<void> {
    await this.page.goto('/checkout/');
    await this.expectReady();
  }

  async expectReady(): Promise<void> {
    await expect(this.paymentOptions.getByRole('radio').first()).toBeVisible();
  }

  async fillAddress(address: Address, section = this.shippingAddress): Promise<void> {
    const field = (name: string) => section.getByRole('textbox', { name, exact: true });
    await section
      .getByRole('combobox', { name: 'Country/Region' })
      .selectOption(countryNames[address.country]);
    await field('First name').fill(address.first_name);
    await field('Last name').fill(address.last_name);
    await field('Address').fill(address.address_1);
    await field('Postal code').fill(address.postcode);
    await field('City').fill(address.city);
  }

  async useDifferentBillingAddress(address: Address): Promise<void> {
    await this.page.getByRole('checkbox', { name: 'Use same address for billing' }).uncheck();
    await this.fillAddress(address, this.billingAddress);
  }

  async chooseDelivery(method: DeliveryMethod): Promise<void> {
    await this.shippingOptions.getByRole('radio', { name: method }).check();
  }

  async payByCard(number: string): Promise<void> {
    await this.paymentOptions.getByRole('radio', { name: 'Credit card (sandbox)' }).check();
    await this.cardNumber.fill(number);
  }

  async payByBankTransfer(): Promise<void> {
    await this.paymentOptions.getByRole('radio', { name: 'Direct bank transfer' }).check();
  }

  async placeOrder(): Promise<void> {
    await this.placeOrderButton.click();
  }

  /** Places the order and returns the HTTP status of the answer, success or refusal. */
  async placeOrderForStatus(): Promise<number> {
    const answer = this.page.waitForResponse(
      (response) => {
        const { pathname, searchParams } = new URL(response.url());
        return (
          response.request().method() === 'POST' &&
          pathname.endsWith('/store/v1/checkout') &&
          // The page also refreshes its totals through the same address.
          !searchParams.has('__experimental_calc_totals')
        );
      },
      // Payment, stock and e-mails: the same limit as the order confirmation (navigationTimeout).
      { timeout: 20_000 },
    );
    await this.placeOrder();
    return (await answer).status();
  }
}
