# CI/CD

| Workflow           | Trigger                | Content                                                                                           |
| ------------------ | ---------------------- | ------------------------------------------------------------------------------------------------- |
| `pull-request.yml` | Pull request to `main` | Static checks, coverage matrix check, commit messages; then critical API tests and UI smoke tests |
| `main.yml`         | Push to `main`         | API, integration, full Chromium suite on 2 shards, critical journeys on Firefox and WebKit        |
| `nightly.yml`      | 02:30 UTC, manual      | Everything above plus mobile, accessibility and visual; critical tests 3 times without retry      |
| `manual.yml`       | Manual                 | Choice of suite and browser, tag, workers and repetitions                                         |

All of them call `run-tests.yml`, which runs a matrix of jobs and merges their results.

```mermaid
flowchart LR
  A[npm ci] --> B[Start and seed the store] --> C[Run a shard] --> D[Blob report]
  D --> E[Merge: HTML, Allure, JUnit, JSON] --> F[Metrics in the job summary] --> G{Quality gate}
```

## Design choices

- **One store per job.** Shards never share data, and starting a store costs less than debugging interference.
- **Quality gate.** Any failed or flaky test, type error, lint warning, unformatted file or stale matrix blocks.
- **Evidence.** Reports are published even when tests fail, and kept 14 days. Store logs are printed on failure.
- **Security.** Workflows have read-only permissions. No repository secret is needed: credentials are generated per job
  and masked.
- **Cost control.** Newer pushes cancel older pull request runs. Every job has a timeout.

The manual workflow offers no environment choice because the store is always created by the job. Targeting a shared
environment would only need other values in `.env`.

## Status

Observed on GitHub on 2026-12-30, all at commit `c7630d3` and without any retry used:

- [`main.yml`](https://github.com/OUANGREMichel/woocommerce-playwright-automation/actions/runs/52679482009): 181 of 181 executions passed.
- [`nightly.yml`](https://github.com/OUANGREMichel/woocommerce-playwright-automation/actions/runs/52679481417): 206 of 206 for the full regression, 141 of 141 for the critical tests repeated 3 times.
- [`manual.yml`](https://github.com/OUANGREMichel/woocommerce-playwright-automation/actions/runs/52679485214): critical integration tests repeated 10 times, 150 of 150.

Earlier runs failed: the causes are in the [execution report](test-execution-report.md#failures-met-on-the-way).
`pull-request.yml` shares the same jobs but has not run yet.
