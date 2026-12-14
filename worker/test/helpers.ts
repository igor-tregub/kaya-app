import { exports } from 'cloudflare:workers';

/** Calls the worker like a browser would. `father` is sent as X-Father-Token. */
export function api(path: string, init: RequestInit & { father?: string } = {}): Promise<Response> {
  const { father, headers, ...rest } = init;
  const h = new Headers(headers);
  if (father) h.set('X-Father-Token', father);
  return exports.default.fetch(new Request(new URL(path, 'https://kaya.test'), { ...rest, headers: h }));
}

export async function json<T>(res: Response): Promise<T> {
  return (await res.json()) as T;
}
