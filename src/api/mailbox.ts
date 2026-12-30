import { type APIRequestContext, expect } from '@playwright/test';
import { z } from 'zod';
import { env } from '../support/env.ts';
import { parse, send } from './http.ts';

const searchSchema = z.object({
  messages: z.array(z.object({ ID: z.string(), Subject: z.string() })),
});
const messageSchema = z.object({ Subject: z.string(), HTML: z.string(), Text: z.string() });

/** Reads what the store e-mailed, through Mailpit. Recipients are unique per test. */
export class Mailbox {
  private readonly context: APIRequestContext;

  constructor(context: APIRequestContext) {
    this.context = context;
  }

  async waitForMessage(recipient: string, subject: RegExp) {
    let id: string | undefined;
    await expect(async () => {
      const response = await send(this.context, 'GET', `${env.MAILPIT_URL}/api/v1/search`, {
        query: { query: `to:"${recipient}"` },
      });
      const { messages } = await parse(response, searchSchema);
      id = messages.find((message) => subject.test(message.Subject))?.ID;
      expect(id, `e-mail to ${recipient} matching ${String(subject)}`).toBeDefined();
    }).toPass({ timeout: 10_000 });

    const response = await send(this.context, 'GET', `${env.MAILPIT_URL}/api/v1/message/${id}`);
    return parse(response, messageSchema);
  }
}
