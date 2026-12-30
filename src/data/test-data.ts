import { randomBytes } from 'node:crypto';
import type { Faker } from '@faker-js/faker';
import type { AdminApi, NewCoupon, NewOrder, NewProduct } from '../api/admin-api.ts';
import { ApiError } from '../api/http.ts';
import type { Category, Coupon, Order, Product } from '../api/schemas/admin.ts';
import { type Address, buildAddress } from './addresses.ts';

export interface Customer {
  id: number;
  email: string;
  password: string;
  address: Address;
}

/** Unwraps a value the scenario cannot continue without. */
export function required<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`Missing ${what}`);
  return value;
}

/** Unique across tests, workers, shards and runs, whatever the data seed. */
export const uniqueId = (): string => randomBytes(5).toString('hex');

export const uniqueEmail = (): string => `shopper-${uniqueId()}@example.test`;

export const strongPassword = (): string => `Aa1!${randomBytes(12).toString('hex')}`;

/**
 * Creates the data one test owns, and deletes it afterwards, including after a failure.
 *
 * Identifiers are random so that a replay never collides with leftovers; business values
 * (names, addresses) come from the seeded faker so that a failure can be reproduced.
 */
export class TestData {
  private readonly api: AdminApi;
  private readonly faker: Faker;
  private readonly cleanups: (() => Promise<void>)[] = [];

  constructor(api: AdminApi, faker: Faker) {
    this.api = api;
    this.faker = faker;
  }

  address(overrides?: Partial<Address>): Address {
    return buildAddress(this.faker, overrides);
  }

  /** Hidden from listings by default, so that catalogue tests never see another test's product. */
  async product(overrides: Partial<NewProduct> = {}): Promise<Product> {
    const id = uniqueId();
    const product = await this.api.products.create({
      name: `${this.faker.commerce.productName()} ${id}`,
      sku: `T-${id}`,
      regular_price: '25.00',
      manage_stock: true,
      stock_quantity: 50,
      catalog_visibility: 'hidden',
      ...overrides,
    });
    this.deleteProductAfterTest(product.id);
    return product;
  }

  async category(): Promise<Category> {
    const category = await this.api.categories.create({ name: `Category ${uniqueId()}` });
    this.afterTest(() => this.api.categories.delete(category.id));
    return category;
  }

  async coupon(rule: Omit<NewCoupon, 'code'>): Promise<Coupon> {
    const coupon = await this.api.coupons.create({ code: `c-${uniqueId()}`, ...rule });
    this.afterTest(() => this.api.coupons.delete(coupon.id));
    return coupon;
  }

  /** A customer whose saved addresses are complete, ready to check out. */
  async customer(overrides: Partial<Address> = {}): Promise<Customer> {
    const address = this.address(overrides);
    const credentials = { email: uniqueEmail(), password: strongPassword() };
    const { id } = await this.api.customers.create({
      ...credentials,
      first_name: address.first_name,
      last_name: address.last_name,
      billing: { ...address, email: credentials.email },
      shipping: address,
    });
    this.afterTest(() => this.api.customers.delete(id));
    return { id, ...credentials, address };
  }

  /** An order placed outside the checkout. Deleted together with the products it contains. */
  order(body: NewOrder): Promise<Order> {
    return this.api.orders.create(body);
  }

  /** Orders are found through the product, so those created by a failed checkout are removed too. */
  deleteProductAfterTest(id: number): void {
    this.afterTest(async () => {
      // "any" leaves out the drafts of the shoppers whose checkout was refused.
      for (const status of ['any', 'checkout-draft']) {
        const { items } = await this.api.orders.list({ product: id, status, per_page: 100 });
        for (const order of items) await this.api.orders.delete(order.id);
      }
      await this.api.products.delete(id);
    });
  }

  /** For accounts created through the UI, which may not exist if the test failed early. */
  deleteCustomerAfterTest(email: string): void {
    this.afterTest(async () => {
      const { items } = await this.api.customers.findByEmail(email);
      for (const customer of items) await this.api.customers.delete(customer.id);
    });
  }

  deleteCouponAfterTest(code: string): void {
    this.afterTest(async () => {
      const { items } = await this.api.coupons.findByCode(code);
      for (const coupon of items) await this.api.coupons.delete(coupon.id);
    });
  }

  /** Runs every cleanup, newest first, and reports all failures instead of stopping at the first. */
  async cleanUp(): Promise<void> {
    const failures: unknown[] = [];
    for (const cleanup of this.cleanups.reverse()) {
      await cleanup().catch((error: unknown) => {
        const alreadyDeleted = error instanceof ApiError && error.status === 404;
        if (!alreadyDeleted) failures.push(error);
      });
    }
    if (failures.length > 0) throw new AggregateError(failures, 'Test data cleanup failed');
  }

  private afterTest(cleanup: () => Promise<void>): void {
    this.cleanups.push(cleanup);
  }
}
