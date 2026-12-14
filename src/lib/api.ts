/** A server answer outside 2xx that is one of ours. `body` keeps extras such as `attemptsLeft` or `retryAfterSec`. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly body: Record<string, unknown>;

  constructor(status: number, code: string, body: Record<string, unknown> = {}) {
    super(`${status} ${code}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

/** The device has no connection (or the server cannot be reached). */
export class OfflineError extends Error {
  constructor() {
    super('offline');
    this.name = 'OfflineError';
  }
}

/** The Cloudflare Access login expired or was refused: the whole app asks to sign in again. */
export class SignInError extends Error {
  constructor() {
    super('sign_in_required');
    this.name = 'SignInError';
  }
}

// 401s with these codes come from our own father checks, not from a login problem.
const FATHER_CODES = new Set(['father_required', 'wrong_pin']);

let fatherToken: () => string | null = () => null;

export function setFatherTokenSource(fn: () => string | null): void {
  fatherToken = fn;
}

// Whether any call hit a SignInError. Stays true until the page is reloaded after signing in.
let signInRequired = false;
const listeners = new Set<() => void>();

function requireSignIn(): SignInError {
  if (!signInRequired) {
    signInRequired = true;
    listeners.forEach((l) => l());
  }
  return new SignInError();
}

export function subscribeSignInRequired(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getSignInRequired = () => signInRequired;

/** For tests. */
export function resetSignInRequired(): void {
  signInRequired = false;
  listeners.forEach((l) => l());
}

function parseJsonObject(text: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(text);
    return value !== null && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export async function api<T>(
  path: string,
  init: { method?: string; body?: unknown; father?: boolean } = {},
): Promise<T> {
  if (navigator.onLine === false) throw new OfflineError();

  // Without X-Requested-With an expired Cloudflare login answers with a cross-site
  // redirect that fetch reports as a network failure, which would read as "No internet".
  const headers = new Headers({ 'X-Requested-With': 'XMLHttpRequest' });
  if (init.body !== undefined) headers.set('Content-Type', 'application/json');
  if (init.father) {
    const token = fatherToken();
    if (token) headers.set('X-Father-Token', token);
  }

  let res: Response;
  try {
    res = await fetch(path, {
      method: init.method ?? 'GET',
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch (e) {
    if (e instanceof TypeError) throw new OfflineError();
    throw e;
  }

  if (res.status === 204) return undefined as T;
  const text = await res.text();
  const body = parseJsonObject(text);
  const code = typeof body?.error === 'string' ? body.error : null;

  if (!res.ok) {
    if (res.status === 403 && code === 'access_denied') throw requireSignIn();
    if (res.status === 401 && !(code !== null && FATHER_CODES.has(code))) throw requireSignIn();
    throw new ApiError(res.status, code ?? 'unknown', body ?? {});
  }

  // A 2xx answer that is not JSON is a login page served in place of our API.
  const parsed: unknown = body ?? (text.trim().startsWith('[') ? safeParse(text) : undefined);
  if (parsed === undefined) throw requireSignIn();
  return parsed as T;
}

function safeParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
