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

/** A live father session token. Sets the PIN first when none exists yet. */
export async function fatherToken(pin = '1234'): Promise<string> {
  const status = await json<{ isSet: boolean }>(await api('/api/father/pin/status'));
  if (!status.isSet) {
    const setup = await api('/api/father/pin/setup', jsonBody('POST', { pin }));
    if (setup.status !== 204) throw new Error(`PIN setup failed: ${setup.status}`);
  }
  const res = await api('/api/father/session', jsonBody('POST', { pin }));
  if (res.status !== 200) throw new Error(`father session failed: ${res.status}`);
  return (await json<{ token: string }>(res)).token;
}

export function jsonBody(method: string, body: unknown): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
}
