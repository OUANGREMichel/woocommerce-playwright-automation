import { defineConfig } from '@playwright/test';
import { reporters } from './playwright.config.ts';

/** Used by CI to turn the blobs of every shard into the reports of a single run. */
export default defineConfig({ testDir: 'tests', reporter: reporters });
