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

/** A request that takes longer than this (weak Wi-Fi) counts as offline. Saves carry a clientId, so retrying is safe. */
export const REQUEST_TIMEOUT_MS = 15_000;

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

export async function api<T>(
  path: string,
  init: {
    method?: string;
    body?: unknown;
    /** `true`: with the current father token. A string: with this token (to end a session the app has already left). */
    father?: boolean | string;
    /** Lets the request finish while the app goes to the background. */
    keepalive?: boolean;
    /** Stops the request when the caller no longer needs the answer. */
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  if (navigator.onLine === false) throw new OfflineError();

  // Without X-Requested-With an expired Cloudflare login answers with a cross-site
  // redirect that fetch reports as a network failure, which would read as "No internet".
  const headers = new Headers({ 'X-Requested-With': 'XMLHttpRequest' });
  if (init.body !== undefined) headers.set('Content-Type', 'application/json');
  if (init.father) {
    const token = typeof init.father === 'string' ? init.father : fatherToken();
    if (token) headers.set('X-Father-Token', token);
  }

  // One timeout covers the request and reading the body; a connection that drops
  // half-way through the body fails as a TypeError.
  const controller = new AbortController();
  if (init.signal?.aborted) throw new OfflineError();
  init.signal?.addEventListener('abort', () => controller.abort(), { once: true });
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let res: Response;
  let text: string;
  try {
    res = await fetch(path, {
      method: init.method ?? 'GET',
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: controller.signal,
      keepalive: init.keepalive,
    });
    text = res.status === 204 ? '' : await res.text();
  } catch (e) {
    if (e instanceof TypeError || controller.signal.aborted) throw new OfflineError();
    throw e;
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 204) return undefined as T;
  const isJson = (res.headers.get('Content-Type') ?? '').toLowerCase().includes('application/json');
  const parsed = isJson ? parseJson(text) : undefined;
  const body = parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
  const code = typeof body?.error === 'string' ? body.error : null;

  if (!res.ok) {
    if (res.status === 403 && code === 'access_denied') throw requireSignIn();
    if (res.status === 401 && !(code !== null && FATHER_CODES.has(code))) throw requireSignIn();
    throw new ApiError(res.status, code ?? 'unknown', body ?? {});
  }

  // A 2xx answer that is not JSON is a login page served in place of our API.
  if (!isJson) throw requireSignIn();
  if (parsed === undefined) throw new ApiError(res.status, 'bad_response');
  return parsed as T;
}
