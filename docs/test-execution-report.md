# Test execution report

Results of one real campaign, on a store built from scratch by the same clone. Figures come from
`npm run report:summary`. The campaign ran as in CI: separate parts, then merged blob reports.

|                   |                                                                        |
| ----------------- | ---------------------------------------------------------------------- |
| Date              | 2026-12-30                                                             |
| Commit            | `5b6d36f`                                                              |
| System under test | WooCommerce 11.4.2, WordPress 7.2.0, Storefront 4.6.2, MariaDB 11.8.10 |
| Machine           | Windows 11, 4 cores, 8 GB of RAM, shop in Docker under WSL 2           |
| Workers           | 4 for the API and visual parts, 2 for the others                       |
| Retries           | None, except the visual part (CI settings, no retry was used)          |

## Result

| Project                  | Executions | Passed  | Failed | Flaky | Not run |
| ------------------------ | ---------- | ------- | ------ | ----- | ------- |
| API                      | 92         | 92      | 0      | 0     | 0       |
| Integration              | 23         | 23      | 0      | 0     | 0       |
| Chromium                 | 50         | 50      | 0      | 0     | 0       |
| Firefox                  | 8          | 8       | 0      | 0     | 0       |
| WebKit                   | 8          | 8       | 0      | 0     | 0       |
| Mobile Chrome (emulated) | 4          | 4       | 0      | 0     | 0       |
| Mobile Safari (emulated) | 4          | 4       | 0      | 0     | 0       |
| Accessibility            | 10         | 10      | 0      | 0     | 0       |
| Visual                   | 7          | 7       | 0      | 0     | 0       |
| **Total**                | **206**    | **206** | **0**  | **0** | **0**   |

182 distinct tests, since some run in several browsers. Total test time: 7 min 43 s.

"Passed" includes 3 tests that fail as expected because of a [known defect](defects.md): DEF-001, DEF-002 and DEF-003.

## Stability

Runs without retry. Counts include the sign-in step.

| Run                                       | Commit    | Workers | Passed    |
| ----------------------------------------- | --------- | ------- | --------- |
| Critical tests, 3 times                   | `5b6d36f` | 2       | 142 / 142 |
| Critical tests, 3 times                   | `93a1574` | 2       | 142 / 142 |
| Back office and purchase journey, 5 times | `93a1574` | 2       | 31 / 31   |
| Critical browser tests                    | `93a1574` | 1       | 24 / 24   |

After the campaign, the database held no order, coupon or account created by the tests.

## Linux check

The same tests were run from a fresh clone at commit `37667c4` in the Playwright Linux image, with the CI settings and no
flaky test: critical API (24), integration (23), Chromium (50), Firefox and WebKit (16), mobile and accessibility (18). The
static checks and the merge of the reports passed there too. The image has Node.js 26, whereas CI uses Node.js 22.

## Failures met on the way

Earlier campaigns failed. None of these failures was solved with a retry or a longer timeout.

| Symptom                                    | Cause                                                                   | Fix                                         |
| ------------------------------------------ | ----------------------------------------------------------------------- | ------------------------------------------- |
| 11 tests fail on a new store only          | WooCommerce creates its order tables on the first back-office visit     | Installation completed while seeding        |
| The cart image differs by 8 pixels         | Baseline taken on a store whose stock had been reduced by manual orders | Baseline taken again on a new store         |
| "Publish" sometimes does nothing           | WordPress ignores clicks during the autosave that follows the title     | The test waits for that request             |
| The order screen is covered on a new store | Full-screen celebration of the first order                              | The manager's "Don't show again" preference |
| The first sign-in lands elsewhere          | Welcome redirect during 30 seconds after the installation               | Redirect cleared while seeding              |

## Not verified

- On GitHub, only the `Main` workflow has been observed ([first run](https://github.com/OUANGREMichel/woocommerce-playwright-automation/actions/runs/52671103656), passed). It covers the API, integration,
  Chromium, Firefox and WebKit projects. Visual, accessibility and mobile tests have only run locally.
- No physical phone and no branded browser (Chrome, Edge, Safari) was used.
