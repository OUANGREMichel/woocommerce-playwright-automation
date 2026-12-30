# Architecture

```mermaid
flowchart TB
  subgraph Tests
    T1[api] & T2[integration] & T3[e2e] & T4[resilience] & T5[accessibility] & T6[visual]
  end
  F[Fixtures<br/>src/fixtures] --> P[Pages and components<br/>src/pages, src/components]
  F --> D[Test data<br/>src/data]
  F --> C[API clients and Zod contracts<br/>src/api]
  F --> DB[(Read-only SQL<br/>src/support/store-database.ts)]
  Tests --> F
  D --> C
  subgraph Docker Compose
    S[WooCommerce + sandbox gateway] --> M[(MariaDB)]
    S --> E[Mailpit]
  end
  P -->|browser| S
  C -->|REST v3, Store API| S
  C --> E
  DB --> M
```

## Responsibilities

| Layer                         | Does                                                                                  | Does not                                             |
| ----------------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `tests/`                      | States the scenario and the expected business result                                  | Contain selectors or HTTP details                    |
| `src/fixtures`                | Wires everything; owns creation and disposal                                          | Hold business logic                                  |
| `src/pages`, `src/components` | Locators and user actions of one page or shared block                                 | Inherit from a base page, or decide what is expected |
| `src/api`                     | One client per audience: `AdminApi` (REST v3), `StorefrontApi` (Store API), `Mailbox` | Return unvalidated JSON                              |
| `src/data`                    | Builds unique data, deletes it, describes the reference catalogue                     | Know about browsers                                  |
| `src/support`                 | Configuration, money, sign-in, database, accessibility                                | Wrap Playwright                                      |

## Notable mechanisms

**Contracts at the call site.** Every response goes through a Zod schema. A schema drift fails where the call is
made, in every suite. Non-2xx answers become an `ApiError` carrying the status and the business code, so a
negative test reads `rejects.toMatchObject({ status: 400, code: '…' })`.

**One session, two views.** `StorefrontApi` built on a page's own request context shares its cookies. The
`session` fixture fills in milliseconds the cart that the page will show.

**Authentication.** The shop manager signs in once (`setup` project, `storageState`), because no test changes that
account. Customers are created per test and signed in over HTTP. The login form has its own tests.

**Money.** Amounts are integers in cents. No expected price goes through floating point.

**Readiness.** The checkout enables "Place Order" before the payment methods are loaded, so `CheckoutPage.open`
waits for them. WordPress ignores clicks during an autosave but only shows it with a CSS class, handled in
`AdminPublishBox`.

## System under test

The image pins WordPress, WooCommerce, Storefront and WP-CLI, with checksums for the downloads. At first start it
installs the shop and seeds a small reference catalogue. Two additions, both kept out of business rules:

- `mu-plugins/test-environment.php` sends e-mails to Mailpit;
- `sandbox-gateway` is a regular WooCommerce payment gateway whose outcome depends on the card number.
