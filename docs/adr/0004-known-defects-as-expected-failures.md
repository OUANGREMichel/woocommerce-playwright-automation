# 4. Known defects are expected failures

**Context.** The suite found defects in a product this team does not maintain. A permanently red pipeline is soon ignored, and
adjusting the expected result would hide the defect.

**Options.** Skip the test; assert the current behaviour; mark the test with `test.fail()`.

**Decision.** `test.fail()`, with the defect id. The test states the right behaviour, runs every time, and breaks the build once
the defect is fixed.

**Consequences.** These tests are counted as passed by Playwright; the execution report mentions them separately.
