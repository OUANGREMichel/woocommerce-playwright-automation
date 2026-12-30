# Test data management

| Kind           | Example                                | Rule                                                                                                                                             |
| -------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Reference data | 21 products, VAT rates, delivery zones | Created by the image, described in `src/data/reference-catalog.ts`. Read-only: tests may browse it or put it in a cart, never order or modify it |
| Owned data     | Products, coupons, customers, orders   | Created by the test through the `data` fixture, deleted when the test ends                                                                       |

## Isolation

- Names, SKUs, coupon codes and e-mails contain a random identifier: workers, shards and repeated runs never collide.
- Owned products are hidden from listings, so catalogue tests are not affected by tests running at the same time.
- A sandbox card number decides the payment outcome. No global switch exists that could affect a parallel test.
- Each CI job starts its own store.

## Cleanup

`TestData` registers a deletion for each creation and runs them in reverse order in the fixture teardown, also
after a failure. Orders are found through the product they contain, which covers orders left by an interrupted
checkout. A cleanup error fails the test instead of being ignored.

A killed process can leave data behind. It is harmless, since identifiers are unique, and `npm run env:reset`
rebuilds everything.

## Reproducing a failure

Business values (names, addresses) come from a Faker instance seeded with `TEST_SEED` and the test id. The seed is
shown in the annotations of every test:

```bash
TEST_SEED=12345 npx playwright test --grep "a guest buys a product"
```

Identifiers stay random on purpose: a replay must not collide with leftovers of the failed run.

## Secrets

`npm run env:init` writes `.env` with random credentials for the disposable store. `.env` and `.auth/` are ignored by
Git, and CI masks the generated values. Traces contain the credentials of throwaway accounts only.
