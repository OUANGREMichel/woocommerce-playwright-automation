import os from 'node:os';
import { type PlaywrightTestConfig, defineConfig, devices } from '@playwright/test';
import { env } from './src/support/env.ts';

const isCI = Boolean(process.env.CI);

// Set once in the main process and inherited by every worker.
process.env.TEST_SEED ??= String(Math.floor(Math.random() * 1_000_000));

export const reporters: NonNullable<PlaywrightTestConfig['reporter']> = [
  ['list'],
  ['html', { open: 'never' }],
  ['junit', { outputFile: 'reports/junit.xml' }],
  ['json', { outputFile: 'reports/results.json' }],
  [
    'allure-playwright',
    {
      environmentInfo: {
        store: env.BASE_URL,
        os: `${os.platform()} ${os.release()}`,
        node: process.version,
        test_seed: process.env.TEST_SEED,
      },
    },
  ],
];

const desktop = { viewport: { width: 1280, height: 900 } };
const needsBrowser = { dependencies: ['setup'] };

export default defineConfig({
  testDir: 'tests',
  outputDir: 'test-results',
  fullyParallel: true,
  forbidOnly: isCI,
  // A retry in CI only collects evidence: a test that needs it still fails the run.
  retries: isCI ? 1 : 0,
  failOnFlakyTests: isCI,
  workers: Number(process.env.WORKERS ?? (isCI ? 4 : 2)),
  timeout: 45_000,
  expect: {
    timeout: 10_000,
    // Rendering is deterministic inside the pinned container, so the tolerance is close to zero.
    // Playwright's default colour threshold (0.2) misses a #6d6d6d to #4d4d4d text change.
    toHaveScreenshot: { threshold: 0.05, maxDiffPixels: 30 },
  },
  // Shards write blobs, merged afterwards with these same reporters.
  reporter: process.env.BLOB_REPORT ? [['dot'], ['blob']] : reporters,
  use: {
    baseURL: env.BASE_URL,
    locale: 'en-US',
    timezoneId: 'UTC',
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
    // DOM snapshots, network and console, without the film strip, the slowest part to record.
    trace: { mode: 'retain-on-failure', screenshots: false },
    screenshot: 'only-on-failure',
    // Same reason: recorded only when a CI retry investigates a failure.
    video: 'on-first-retry',
  },
  projects: [
    { name: 'setup', testMatch: 'setup/*.setup.ts' },
    { name: 'api', testDir: 'tests/api' },
    {
      name: 'integration',
      testDir: 'tests/integration',
      use: { ...devices['Desktop Chrome'], ...desktop },
      ...needsBrowser,
    },
    {
      name: 'chromium',
      testMatch: ['e2e/**/*.spec.ts', 'resilience/**/*.spec.ts'],
      use: { ...devices['Desktop Chrome'], ...desktop },
    },
    {
      name: 'accessibility',
      testDir: 'tests/accessibility',
      use: { ...devices['Desktop Chrome'], ...desktop },
    },
    // Other engines only replay the journeys where a browser difference would cost revenue.
    ...(['Firefox', 'Safari'] as const).map((browser) => ({
      name: browser === 'Safari' ? 'webkit' : 'firefox',
      testDir: 'tests/e2e',
      grep: /@critical/,
      use: { ...devices[`Desktop ${browser}`], ...desktop },
    })),
    {
      name: 'mobile-chrome',
      testDir: 'tests/e2e',
      grep: /@mobile/,
      use: devices['Pixel 7'],
    },
    {
      name: 'mobile-safari',
      testDir: 'tests/e2e',
      grep: /@mobile/,
      use: devices['iPhone 15'],
    },
    // Pixels depend on the OS font stack: this project only exists inside the pinned container
    // started by scripts/visual.mjs.
    ...(process.env.VISUAL
      ? [
          {
            name: 'visual',
            testDir: 'tests/visual',
            snapshotPathTemplate: '{testDir}/__screenshots__/{arg}{ext}',
            use: { ...devices['Desktop Chrome'], ...desktop },
          },
        ]
      : []),
  ],
});
