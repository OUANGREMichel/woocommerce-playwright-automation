import type { APIRequestContext, APIResponse } from '@playwright/test';
import { z } from 'zod';

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';

export interface RequestOptions {
  body?: unknown;
  query?: Record<string, string | number | boolean> | undefined;
  headers?: Record<string, string>;
}

const errorBody = z.object({ code: z.string(), message: z.string() });

/** A non-2xx answer. Negative tests assert on `status` and `code`. */
export class ApiError extends Error {
  override readonly name = 'ApiError';
  readonly status: number;
  readonly code: string;

  constructor(request: string, status: number, code: string, detail: string) {
    super(`${request} answered ${status} ${code}: ${detail}`);
    this.status = status;
    this.code = code;
  }
}

/** Sends a request and turns every non-2xx answer into an ApiError. */
export async function send(
  context: APIRequestContext,
  method: Method,
  url: string,
  { body, query, headers }: RequestOptions = {},
): Promise<APIResponse> {
  const response = await context.fetch(url, {
    method,
    ...(body !== undefined && { data: body }),
    ...(query && { params: query }),
    ...(headers && { headers }),
  });
  if (response.ok()) return response;

  const text = await response.text();
  const parsed = errorBody.safeParse(safeJson(text));
  throw new ApiError(
    `${method} ${url}`,
    response.status(),
    parsed.data?.code ?? 'unstructured_error',
    parsed.data?.message ?? text.slice(0, 200),
  );
}

/** Parses the answer against its contract, so a schema drift fails at the call site. */
export async function parse<T extends z.ZodType>(
  response: APIResponse,
  schema: T,
): Promise<z.infer<T>> {
  const result = schema.safeParse(await response.json());
  if (!result.success) {
    throw new Error(`Contract violation on ${response.url()}\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined; // Not JSON, e.g. an HTML error page: reported as unstructured_error.
  }
}
