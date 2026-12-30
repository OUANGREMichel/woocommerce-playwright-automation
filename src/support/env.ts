import { existsSync } from 'node:fs';
import { z } from 'zod';

if (existsSync('.env')) process.loadEnvFile('.env');

const secret = z
  .string()
  .min(12)
  .refine((value) => value !== '__GENERATE__');

const schema = z.object({
  BASE_URL: z.url(),
  MAILPIT_URL: z.url(),
  DB_HOST: z.string().min(1),
  DB_PORT: z.coerce.number().int(),
  DB_NAME: z.string().min(1),
  DB_USER: z.string().min(1),
  DB_PASSWORD: secret,
  ADMIN_USER: z.string().min(1),
  ADMIN_APP_PASSWORD: secret,
  MANAGER_USER: z.string().min(1),
  MANAGER_PASSWORD: secret,
  MANAGER_APP_PASSWORD: secret,
});

const result = schema.safeParse(process.env);
if (!result.success) {
  throw new Error(
    `Invalid test environment. Run "npm run env:init" or set the variables.\n${z.prettifyError(result.error)}`,
  );
}

export const env = result.data;
