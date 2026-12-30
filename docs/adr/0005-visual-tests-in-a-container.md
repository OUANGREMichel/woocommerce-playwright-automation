# 5. Visual tests only run in a pinned container

**Context.** Font rendering differs between Windows, macOS and Linux, and between versions of the same OS.

**Options.** One baseline per platform; a loose threshold; a single rendering environment.

**Decision.** The visual project only exists inside the official Playwright image matching the installed version. With
deterministic rendering, the tolerance is close to zero (`threshold: 0.05`, 30 pixels).

**Consequences.** A text colour changed from `#6d6d6d` to `#4d4d4d` makes all 7 tests fail; Playwright's default threshold missed
it. Docker is required. Baselines are updated with `npm run test:visual -- --update-snapshots` and reviewed as images in the
pull request, never by CI.
