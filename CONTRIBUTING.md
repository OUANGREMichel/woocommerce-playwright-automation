# Contributing

## Setup

```bash
npm ci && npx playwright install
npm run env:up
npm run test:smoke
```

## Adding a test

1. Choose the lowest level that can fail for the right reason: API, then integration, then UI.
2. Find the rule before writing the expected result: documentation, source code, then a manual check. Never copy the current
   output into an assertion.
3. Create data with the `data` fixture. Do not order or modify the reference catalogue.
4. Tag the test with its risk (`@R01` to `@R11`, see `scripts/risks.mjs`), its suite, and `@critical`, `@smoke`, `@mobile` or
   `@negative` when relevant.
5. Run it several times: `npx playwright test my.spec.ts --repeat-each=5`.
6. Update the matrix: `npm run docs:coverage`.

## Conventions

- Locators: role, label, then text. A CSS class needs a comment explaining why nothing better exists.
- Page objects expose locators and actions. Expected results stay in the tests, apart from shared readiness and totals checks.
- No fixed wait, no `force`, no `skip`, no `any`: the lint configuration enforces it.
- Amounts are integers in cents, or literal strings when read from the API.
- Commits follow [Conventional Commits](https://www.conventionalcommits.org), checked by a hook.

## When a test fails

Open the trace (`npm run report`), then decide:

| Cause       | Action                                                                                |
| ----------- | ------------------------------------------------------------------------------------- |
| Product     | Add it to `docs/defects.md`, state the right behaviour in a test marked `test.fail()` |
| Test        | Fix the cause. A longer timeout needs a measured, legitimate duration                 |
| Environment | Fix `infrastructure/` so that it cannot happen again                                  |

## Visual baselines

`npm run test:visual -- --update-snapshots`, then look at every changed image before committing it. Explain the change in the
pull request.
