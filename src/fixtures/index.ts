import { Faker, en } from '@faker-js/faker';
import { type APIRequestContext, type Page, test as base } from '@playwright/test';
import { AdminApi } from '../api/admin-api.ts';
import { Mailbox } from '../api/mailbox.ts';
import { StorefrontApi } from '../api/storefront-api.ts';
import { SiteHeader } from '../components/site-header.ts';
import { type Customer, TestData } from '../data/test-data.ts';
import { AccountPage } from '../pages/account-page.ts';
import { CartPage } from '../pages/cart-page.ts';
import { CheckoutPage } from '../pages/checkout-page.ts';
import { ListingPage } from '../pages/listing-page.ts';
import { OrderReceivedPage } from '../pages/order-received-page.ts';
import { ProductPage } from '../pages/product-page.ts';
import { managerSession } from '../support/paths.ts';
import { env } from '../support/env.ts';
import { signIn } from '../support/sign-in.ts';
import { StoreDatabase } from '../support/store-database.ts';

interface WorkerFixtures {
  adminContext: APIRequestContext;
  /** Administrator REST client: prepares data and reads back facts. */
  adminApi: AdminApi;
  /** Shop-manager REST client. */
  managerApi: AdminApi;
  db: StoreDatabase;
}

interface TestFixtures {
  /** Data owned by this test, deleted when it ends. */
  data: TestData;
  mailbox: Mailbox;
  /** Opens an independent guest session against the Store API. */
  newShopper: () => Promise<StorefrontApi>;
  /** Unauthenticated HTTP context. */
  anonymous: APIRequestContext;
  /** The Store API seen from the page's own session: fills the cart the page will show. */
  session: StorefrontApi;
  /** A new customer, already signed in on `page`. */
  customer: Customer;
  /** A separate browser session signed in to the back office. */
  managerPage: Page;
  header: SiteHeader;
  listingPage: ListingPage;
  productPage: ProductPage;
  cartPage: CartPage;
  checkoutPage: CheckoutPage;
  orderReceivedPage: OrderReceivedPage;
  accountPage: AccountPage;
}

export const basicAuth = (user: string, password: string) => ({
  Authorization: `Basic ${Buffer.from(`${user}:${password}`).toString('base64')}`,
});

export const test = base.extend<TestFixtures, WorkerFixtures>({
  adminContext: [
    async ({ playwright }, use) => {
      const context = await playwright.request.newContext({
        baseURL: env.BASE_URL,
        extraHTTPHeaders: basicAuth(env.ADMIN_USER, env.ADMIN_APP_PASSWORD),
      });
      await use(context);
      await context.dispose();
    },
    { scope: 'worker' },
  ],
  adminApi: [
    async ({ adminContext }, use) => {
      await use(new AdminApi(adminContext));
    },
    { scope: 'worker' },
  ],
  managerApi: [
    async ({ playwright }, use) => {
      const context = await playwright.request.newContext({
        baseURL: env.BASE_URL,
        extraHTTPHeaders: basicAuth(env.MANAGER_USER, env.MANAGER_APP_PASSWORD),
      });
      await use(new AdminApi(context));
      await context.dispose();
    },
    { scope: 'worker' },
  ],
  db: [
    // eslint-disable-next-line no-empty-pattern -- Playwright requires a destructured argument.
    async ({}, use) => {
      const db = await StoreDatabase.connect();
      await use(db);
      await db.close();
    },
    { scope: 'worker' },
  ],

  data: async ({ adminApi }, use, testInfo) => {
    const runSeed = Number(process.env.TEST_SEED);
    const faker = new Faker({ locale: en });
    faker.seed([runSeed, ...Buffer.from(testInfo.testId)]);
    testInfo.annotations.push({ type: 'TEST_SEED', description: String(runSeed) });
    const data = new TestData(adminApi, faker);
    await use(data);
    await data.cleanUp();
  },
  mailbox: async ({ anonymous }, use) => {
    await use(new Mailbox(anonymous));
  },
  newShopper: async ({ playwright }, use) => {
    const contexts: APIRequestContext[] = [];
    await use(async () => {
      const context = await playwright.request.newContext({ baseURL: env.BASE_URL });
      contexts.push(context);
      return new StorefrontApi(context);
    });
    await Promise.all(contexts.map((context) => context.dispose()));
  },
  anonymous: async ({ playwright }, use) => {
    const context = await playwright.request.newContext({ baseURL: env.BASE_URL });
    await use(context);
    await context.dispose();
  },
  session: async ({ context }, use) => {
    await use(new StorefrontApi(context.request));
  },
  customer: async ({ data, context }, use) => {
    const customer = await data.customer();
    await signIn(context, customer);
    await use(customer);
  },
  managerPage: async ({ browser }, use) => {
    const context = await browser.newContext({
      baseURL: env.BASE_URL,
      storageState: managerSession,
    });
    await use(await context.newPage());
    await context.close();
  },

  header: async ({ page }, use) => use(new SiteHeader(page)),
  listingPage: async ({ page }, use) => use(new ListingPage(page)),
  productPage: async ({ page }, use) => use(new ProductPage(page)),
  cartPage: async ({ page }, use) => use(new CartPage(page)),
  checkoutPage: async ({ page }, use) => use(new CheckoutPage(page)),
  orderReceivedPage: async ({ page }, use) => use(new OrderReceivedPage(page)),
  accountPage: async ({ page }, use) => use(new AccountPage(page)),
});

export { expect } from '@playwright/test';
