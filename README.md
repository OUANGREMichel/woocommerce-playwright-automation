# WooCommerce test automation

Risk-based API, integration and UI tests for a real WooCommerce shop, with Playwright and TypeScript. The shop runs in
Docker, is seeded from scratch, and one command starts it.

[![Main](https://github.com/OUANGREMichel/woocommerce-playwright-automation/actions/workflows/main.yml/badge.svg)](https://github.com/OUANGREMichel/woocommerce-playwright-automation/actions/workflows/main.yml) ![Playwright](https://img.shields.io/badge/Playwright-1.66-2EAD33) ![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6) ![WooCommerce](https://img.shields.io/badge/WooCommerce-11.4-7F54B3) ![License](https://img.shields.io/badge/license-MIT-blue)

**What to look at first**

|                                                                      |                                                                            |
| -------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Two browsers pay for the last unit at the same time, and one gets it | [inventory.spec.ts](tests/integration/inventory.spec.ts)                   |
| VAT, delivery and rounding checked against hand-computed amounts     | [pricing.spec.ts](tests/api/pricing.spec.ts)                               |
| Payment outage, price change and double click during the checkout    | [checkout-integrity.spec.ts](tests/integration/checkout-integrity.spec.ts) |
| 4 defects found in the application, analysed and reproducible        | [defects.md](docs/defects.md)                                              |
| Typed clients whose responses are validated by Zod contracts         | [src/api](src/api)                                                         |

## Results

| Tests                                        | Distinct | Last full campaign                                                  |
| -------------------------------------------- | -------- | ------------------------------------------------------------------- |
| API                                          | 92       | 92 / 92                                                             |
| Integration (browser, API, database, e-mail) | 23       | 23 / 23                                                             |
| UI and resilience                            | 50       | 50 / 50 on Chromium, 24 / 24 on Firefox, WebKit and emulated phones |
| Accessibility                                | 10       | 10 / 10                                                             |
| Visual                                       | 7        | 7 / 7                                                               |
| **Total**                                    | **182**  | **206 / 206 executions, first attempt, no retry**                   |

Three of these tests cover known defects and are expected to fail. Critical tests also passed 3 times in a row without retry.
Run locally on 2026-12-30 on a store built from scratch: see the [execution report](docs/test-execution-report.md), including
the failures met on the way.

![Playwright HTML report of the campaign](docs/images/playwright-report.png)

## Business context

An online shop loses money when it oversells, charges the wrong amount or loses an order after a payment problem. The suite is
organised around [11 such risks](docs/test-strategy.md). Each test is tagged with the risks it covers, and the
[coverage matrix](docs/risk-coverage-matrix.md) is generated from the code.

## Quick start

Prerequisites: Node.js 22.22 or later, Docker with Compose (Docker Desktop, a Linux engine, or Docker inside the default WSL
distribution), about 1 GB of free memory for the shop.

```bash
npm ci
npx playwright install
npm run env:up        # generates .env with random credentials, builds, starts and seeds the shop
npm run test:smoke
npm run report
```

The shop is on <http://localhost:8090> and its mailbox on <http://localhost:8026>. Accounts are in `.env`. If a port is taken,
change it in `.env` before starting. Under WSL, keep a WSL terminal open, or Windows stops the distribution when idle.

## Running tests

| Command                                                                     | Scope                                                                 |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `npm test`                                                                  | Everything except visual tests                                        |
| `npm run test:smoke` / `test:critical` / `test:regression`                  | By importance                                                         |
| `npm run test:api` / `test:integration` / `test:e2e` / `test:accessibility` | By suite                                                              |
| `npm run test:cross-browser` / `test:mobile`                                | Firefox and WebKit / emulated phones                                  |
| `npm run test:visual`                                                       | Visual comparison, inside the Playwright container                    |
| `npm run test:ci`                                                           | Everything, with the CI gate: a test that needs a retry fails the run |
| `npm run test:repeat`                                                       | Critical tests 3 times, without retry                                 |
| `npm run test:ui` / `test:headed` / `test:debug`                            | Development                                                           |
| `npx playwright test --grep @R04`                                           | By business risk                                                      |
| `npm run report` / `report:summary`                                         | HTML report / metrics of the last run                                 |
| `npm run report:allure:generate && npm run report:allure`                   | Allure report                                                         |
| `npm run typecheck` / `lint` / `format:check`                               | Static checks                                                         |
| `npm run env:reset` / `env:down` / `env:logs`                               | Rebuild from scratch / stop / inspect the shop                        |

`WORKERS=4` changes the parallelism. The default is 2, sized for a 4-core laptop that also runs the shop.

## Architecture

```mermaid
flowchart LR
  T[Tests] --> F[Fixtures]
  F --> P[Pages and components]
  F --> D[Owned test data]
  F --> C[API clients + contracts]
  D --> C
  P --> S[WooCommerce]
  C --> S
  S --> DB[(MariaDB)]
  S --> M[Mailpit]
```

```text
infrastructure/store   Image of the shop: pinned versions, seed, sandbox payment gateway
src/api                REST and Store API clients, Zod schemas
src/data               Test data, reference catalogue, sandbox cards
src/fixtures           Dependency injection, sign-in, cleanup
src/pages, components  Page and component objects
tests                  api, integration, e2e, resilience, accessibility, visual
```

Details: [architecture](docs/architecture.md), [test data](docs/test-data-management.md), [CI/CD](docs/ci-cd.md),
[contributing](CONTRIBUTING.md).

## Technical decisions

| Decision                                                                            | Reason                                                   |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------- |
| [WooCommerce](docs/adr/0001-woocommerce-as-system-under-test.md)                    | Real pricing, stock and refund rules in 0.5 GB of memory |
| [Offline payment gateway](docs/adr/0002-offline-sandbox-gateway.md)                 | Real backend path, no secret, parallel-safe outcomes     |
| [Rules tested through the API](docs/adr/0003-rules-tested-through-the-api.md)       | Combinations 3.5 times faster than in a browser          |
| [Defects as expected failures](docs/adr/0004-known-defects-as-expected-failures.md) | Neither a red pipeline nor a hidden defect               |
| [Visual tests in a container](docs/adr/0005-visual-tests-in-a-container.md)         | Same pixels everywhere, near-zero tolerance              |

## CI/CD

Pull requests run static checks, critical API tests and smoke tests. `main` runs the regression on shards and three browser
engines. The nightly run adds mobile, accessibility, visual and stability checks. Each job starts its own shop, reports are
merged, and a flaky test fails the gate. See [ci-cd.md](docs/ci-cd.md).

## Known limitations

- The `Main`, [nightly](https://github.com/OUANGREMichel/woocommerce-playwright-automation/actions/runs/52679481417) and manual workflows have been observed on GitHub. The pull request workflow has not run yet.
- Payments are simulated by a local gateway. No real provider, 3-D Secure or webhook is involved.
- Mobile projects are emulations, not physical devices.
- Automated accessibility checks find part of the problems and are not a WCAG conformance statement.
- Wishlists do not exist in WooCommerce core, so they are not covered.

## Possible next steps

Contract tests against the next WooCommerce release, a provider sandbox (Stripe test mode) behind the same scenarios, and
publication of the Allure history to follow stability over time.

## About this project

Personal portfolio project. The shop, its customers and its orders are fictitious. It was built with extensive use of an AI
coding agent (Claude Code), including the code, the analysis and the documentation. Results shown here come from actual runs.
