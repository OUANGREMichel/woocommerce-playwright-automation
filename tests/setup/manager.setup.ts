import { expect, test as setup } from '@playwright/test';
import { env } from '../../src/support/env.ts';
import { managerSession } from '../../src/support/paths.ts';

// eslint-disable-next-line playwright/require-top-level-describe -- a setup step, not a suite.
setup('sign the shop manager in to the back office', async ({ page }) => {
  await page.goto('/wp-login.php');
  const username = page.getByRole('textbox', { name: 'Username or Email Address' });
  // WordPress moves the focus to this field 200 ms after the page is displayed. A password typed at
  // that moment would end up here.
  await expect(username).toBeFocused();
  await username.fill(env.MANAGER_USER);
  await page.getByRole('textbox', { name: 'Password' }).fill(env.MANAGER_PASSWORD);
  await page.getByRole('button', { name: 'Log In' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  await page.context().storageState({ path: managerSession });
});
