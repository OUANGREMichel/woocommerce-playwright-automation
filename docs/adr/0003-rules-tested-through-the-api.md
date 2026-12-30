# 3. Business rules are tested through the API

**Context.** Pricing, promotion and stock rules have many combinations. A UI test takes about 3.5 times longer than an API test
(medians of 4.9 s and 1.4 s in the [last campaign](../test-execution-report.md)).

**Decision.** Combinations are tested on the Store API, which the shop's own front end calls. The UI suite keeps one
representative case per behaviour, and checks what only a browser can show. Data is prepared through the API in every suite.

**Consequences.** More than half of the tests need no browser. A display-only defect may escape the API suite, as DEF-003 did:
hence the UI checks of the summary.
