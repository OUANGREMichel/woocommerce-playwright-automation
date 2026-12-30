import type { BrowserContext } from '@playwright/test';

/**
 * Signs a customer in by posting the login form over HTTP; the session lands in the context's
 * cookies. The login UI has its own tests, other scenarios should not pay for it again.
 */
export async function signIn(
  context: BrowserContext,
  { email, password }: { email: string; password: string },
): Promise<void> {
  const form = await (await context.request.get('/my-account/')).text();
  const nonce = /name="woocommerce-login-nonce" value="(\w+)"/.exec(form)?.[1];
  if (!nonce) throw new Error('No login form on /my-account/: is the context already signed in?');

  const response = await context.request.post('/my-account/', {
    form: { username: email, password, 'woocommerce-login-nonce': nonce, login: 'Log in' },
  });
  if (!(await response.text()).includes('customer-logout')) {
    throw new Error(`Sign-in failed for ${email}`);
  }
}
