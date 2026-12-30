# Test strategy

## Objective

Give a fast and trustworthy answer to one question: can this version of the shop take orders, charge
the right amount and deliver what is in stock? Effort follows business risk, not the number of screens.

## Risks and priorities

| Id  | Risk                                                 | Consequence of a regression                | Priority |
| --- | ---------------------------------------------------- | ------------------------------------------ | -------- |
| R01 | Overselling or wrong stock                           | Cancelled orders, refunds, lost trust      | P0       |
| R02 | Wrong amount charged (price, VAT, delivery)          | Direct financial loss, tax exposure        | P0       |
| R03 | Payment failure losing or duplicating an order       | Lost sale, double charge, disputes         | P0       |
| R05 | Account, session or data exposed to someone else     | Personal data breach                       | P0       |
| R04 | Promotion misapplied                                 | Margin loss or refused legitimate discount | P1       |
| R06 | Cart lost or corrupted                               | Abandoned purchase                         | P1       |
| R07 | Order lifecycle, refund or notification inconsistent | Support cost, accounting errors            | P1       |
| R08 | Product cannot be found                              | Lost sale                                  | P1       |
| R09 | Back-office change not reflected in the shop         | Selling at the wrong price                 | P1       |
| R10 | Purchase path not accessible                         | Excluded customers, legal exposure         | P2       |
| R11 | Key page visually broken                             | Lower conversion                           | P2       |

Every test carries the tag of the risks it covers. The [coverage matrix](risk-coverage-matrix.md) is
generated from those tags, and the pull request pipeline fails if it is out of date.

## Test levels

| Level               | Question it answers                                                 | Why this level                                                                                          |
| ------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| API                 | Are the business rules right?                                       | Pricing, promotions and stock have many combinations: about 0.5 s each here, 10 times more in a browser |
| Integration         | Do shop, back office, e-mail and database agree? Under concurrency? | Failures live between components                                                                        |
| E2E (UI)            | Can a shopper complete the journey?                                 | Only what depends on the interface; preconditions are created by API                                    |
| Resilience (mocked) | Does the front end cope with a failing backend?                     | Failures that cannot be triggered on demand. Real payment refusals are tested without mocks             |
| Accessibility       | Is there a new barrier on the purchase path?                        | axe rules plus targeted keyboard and focus checks                                                       |
| Visual              | Did a key page change unexpectedly?                                 | Pages made of reference data only                                                                       |

## Design techniques

| Technique           | Where                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------- |
| Boundary values     | Stock (n, n+1), free delivery (99.99 / 100.00), minimum spend (49.99 / 50.00), price filters, page size |
| Decision table      | Destination and VAT rate; discount type and cart total                                                  |
| State transitions   | Order status and the resulting stock                                                                    |
| Equivalence classes | Invalid e-mails, postcodes and cards                                                                    |
| Error guessing      | Double click, expired promotion, price or stock changed during the checkout, lost connection            |

Pairwise generation was considered and left out: the rules that interact (country, VAT, delivery) have few
enough values to be listed.

Expected amounts are literals worked out from the shop's rules. Tests never recompute a price, since that
would duplicate the bug they are looking for.

## Scope

In scope: accounts, catalogue, cart, promotions, checkout, sandbox payments, orders, refunds, stock, product
and promotion administration, transactional e-mails.

Out of scope:

| Item                   | Reason                                                                     |
| ---------------------- | -------------------------------------------------------------------------- |
| Wishlists              | Not a WooCommerce core feature                                             |
| Real payment providers | The offline sandbox gateway exercises the shop's side of the contract only |
| Load testing           | A burst of 8 buyers checks correctness under concurrency, not capacity     |
| Penetration testing    | Only functional authorization is covered                                   |
| Physical devices       | Mobile projects are emulations: viewport, touch and user agent             |
| Session expiry by time | Simulated by removing the session cookie                                   |

## Browser matrix

| Project                      | Tests                | Reason                                                          |
| ---------------------------- | -------------------- | --------------------------------------------------------------- |
| Chromium                     | All UI suites        | Reference browser                                               |
| Firefox, WebKit              | `@critical` journeys | A rendering engine difference matters where revenue is at stake |
| Mobile Chrome, Mobile Safari | `@mobile` journeys   | Purchase and navigation on small screens                        |

## Entry and exit criteria

Entry: the store is healthy (its health check passes only after provisioning), type checking and lint pass.

A version can be released when:

- every P0 and P1 test passes on the first attempt; a flaky test counts as a failure;
- no accessibility violation is missing from the baseline and no visual difference is unreviewed;
- known defects are documented in [defects.md](defects.md) and accepted by the product owner.

## Unstable tests

CI retries once, only to record evidence (`failOnFlakyTests` still fails the run). The nightly pipeline runs
every critical test three times without retry. A flaky test is analysed from its trace and classified as
product, test or environment; timeouts are raised only when a legitimate duration was measured.
