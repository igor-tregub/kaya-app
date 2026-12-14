import { afterEach, beforeEach, vi } from 'vitest';
import { REQUEST_TIMEOUT_MS, ApiError, OfflineError, SignInError, api, resetSignInRequired, setFatherTokenSource } from './api';

function respond(status: number, body: string | null, contentType = 'application/json') {
  return new Response(body, { status, headers: body === null ? {} : { 'Content-Type': contentType } });
}

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  setFatherTokenSource(() => null);
  resetSignInRequired();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('returns parsed JSON and sends X-Requested-With on every call', async () => {
  fetchMock.mockResolvedValue(respond(200, '{"ok":true}'));
  await expect(api('/api/health')).resolves.toEqual({ ok: true });
  const init = fetchMock.mock.calls[0][1] as RequestInit;
  expect(new Headers(init.headers).get('X-Requested-With')).toBe('XMLHttpRequest');
});

it('sends a JSON body with its content type', async () => {
  fetchMock.mockResolvedValue(respond(201, '{"id":"a"}'));
  await api('/api/activities', { method: 'POST', body: { a: 1 } });
  const init = fetchMock.mock.calls[0][1] as RequestInit;
  expect(init.method).toBe('POST');
  expect(init.body).toBe('{"a":1}');
  expect(new Headers(init.headers).get('Content-Type')).toBe('application/json');
});

it('returns undefined for a 204 answer', async () => {
  fetchMock.mockResolvedValue(respond(204, null));
  await expect(api('/api/father/pin', { method: 'PUT', body: { pin: '1234' } })).resolves.toBeUndefined();
});

it('maps a 400 error body to ApiError with status, code and body', async () => {
  fetchMock.mockResolvedValue(respond(400, '{"error":"invalid_date"}'));
  const err = await api('/api/state').catch((e: unknown) => e);
  expect(err).toBeInstanceOf(ApiError);
  expect(err).toMatchObject({ status: 400, code: 'invalid_date', body: { error: 'invalid_date' } });
});

it('keeps the extras of wrong_pin and locked answers', async () => {
  fetchMock.mockResolvedValueOnce(respond(401, '{"error":"wrong_pin","attemptsLeft":3}'));
  const wrong = await api('/api/father/session', { method: 'POST', body: { pin: '0000' } }).catch((e: unknown) => e);
  expect(wrong).toBeInstanceOf(ApiError);
  expect(wrong).toMatchObject({ status: 401, code: 'wrong_pin', body: { attemptsLeft: 3 } });

  fetchMock.mockResolvedValueOnce(respond(423, '{"error":"locked","retryAfterSec":30}'));
  const locked = await api('/api/father/session', { method: 'POST', body: { pin: '0000' } }).catch((e: unknown) => e);
  expect(locked).toMatchObject({ status: 423, code: 'locked', body: { retryAfterSec: 30 } });
});

it('keeps a 401 father_required as ApiError', async () => {
  fetchMock.mockResolvedValue(respond(401, '{"error":"father_required"}'));
  const err = await api('/api/father/goal', { father: true }).catch((e: unknown) => e);
  expect(err).toBeInstanceOf(ApiError);
  expect(err).toMatchObject({ status: 401, code: 'father_required' });
});

it('turns a 401 with an HTML body into SignInError', async () => {
  fetchMock.mockResolvedValue(respond(401, '<html>Login</html>', 'text/html'));
  await expect(api('/api/state')).rejects.toBeInstanceOf(SignInError);
});

it('turns a 401 with an unknown error code into SignInError', async () => {
  fetchMock.mockResolvedValue(respond(401, '{"error":"something_else"}'));
  await expect(api('/api/state')).rejects.toBeInstanceOf(SignInError);
});

it('turns a 403 access_denied into SignInError, but not other 403 codes', async () => {
  fetchMock.mockResolvedValueOnce(respond(403, '{"error":"access_denied"}'));
  await expect(api('/api/state')).rejects.toBeInstanceOf(SignInError);
  fetchMock.mockResolvedValueOnce(respond(403, '{"error":"nope"}'));
  await expect(api('/api/state')).rejects.toBeInstanceOf(ApiError);
});

it('turns a 2xx HTML answer (a login page) into SignInError', async () => {
  fetchMock.mockResolvedValue(respond(200, '<html>Login</html>', 'text/html'));
  await expect(api('/api/state')).rejects.toBeInstanceOf(SignInError);
});

it('does not treat our own 4xx and 5xx codes as login problems', async () => {
  fetchMock.mockResolvedValueOnce(respond(404, '{"error":"not_found"}'));
  await expect(api('/api/x')).rejects.toMatchObject({ status: 404, code: 'not_found' });
  fetchMock.mockResolvedValueOnce(respond(500, 'Internal Server Error', 'text/plain'));
  await expect(api('/api/x')).rejects.toBeInstanceOf(ApiError);
});

it('throws OfflineError when fetch rejects with a TypeError', async () => {
  fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
  await expect(api('/api/state')).rejects.toBeInstanceOf(OfflineError);
});

it('throws OfflineError without calling fetch when the browser is offline', async () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  await expect(api('/api/state')).rejects.toBeInstanceOf(OfflineError);
  expect(fetchMock).not.toHaveBeenCalled();
});

it('sends X-Father-Token only when father is true', async () => {
  setFatherTokenSource(() => 'tok');
  fetchMock.mockImplementation(() => Promise.resolve(respond(200, '{}')));
  await api('/api/father/goal', { father: true });
  await api('/api/state');
  expect(new Headers((fetchMock.mock.calls[0][1] as RequestInit).headers).get('X-Father-Token')).toBe('tok');
  expect(new Headers((fetchMock.mock.calls[1][1] as RequestInit).headers).has('X-Father-Token')).toBe(false);
});

it('sends no token header when there is no token', async () => {
  fetchMock.mockImplementation(() => Promise.resolve(respond(200, '{}')));
  await api('/api/father/goal', { father: true });
  expect(new Headers((fetchMock.mock.calls[0][1] as RequestInit).headers).has('X-Father-Token')).toBe(false);
});

it('accepts any JSON value on a 2xx answer, including arrays and null', async () => {
  fetchMock.mockImplementationOnce(() => Promise.resolve(respond(200, '[1,2]')));
  await expect(api('/api/x')).resolves.toEqual([1, 2]);
  fetchMock.mockImplementationOnce(() => Promise.resolve(respond(200, 'null')));
  await expect(api('/api/x')).resolves.toBeNull();
});

it('decides a 2xx login page by Content-Type, not by body shape', async () => {
  fetchMock.mockResolvedValue(respond(200, '{"looks":"like json"}', 'text/html'));
  await expect(api('/api/x')).rejects.toBeInstanceOf(SignInError);
});

it('throws OfflineError when the connection drops while reading the body', async () => {
  const res = respond(200, '{}');
  vi.spyOn(res, 'text').mockRejectedValue(new TypeError('network connection was lost'));
  fetchMock.mockResolvedValue(res);
  await expect(api('/api/state')).rejects.toBeInstanceOf(OfflineError);
});

describe('timeout', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));
  afterEach(() => vi.useRealTimers());

  const hangUntilAborted = (signal: AbortSignal) =>
    new Promise<never>((_, reject) =>
      signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError'))),
    );

  it('reports a request that never answers as OfflineError after 15 s', async () => {
    fetchMock.mockImplementation((_url: string, init: RequestInit) => hangUntilAborted(init.signal!));
    const result = api('/api/state').catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS - 1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(await result).toBeInstanceOf(OfflineError);
  });

  it('also covers a body that never finishes', async () => {
    const res = respond(200, '{}');
    fetchMock.mockImplementation((_url: string, init: RequestInit) => {
      vi.spyOn(res, 'text').mockImplementation(() => hangUntilAborted(init.signal!));
      return Promise.resolve(res);
    });
    const result = api('/api/state').catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
    expect(await result).toBeInstanceOf(OfflineError);
  });

  it('clears the timer after a normal answer', async () => {
    fetchMock.mockResolvedValue(respond(200, '{}'));
    await api('/api/state');
    expect(vi.getTimerCount()).toBe(0);
  });
});
