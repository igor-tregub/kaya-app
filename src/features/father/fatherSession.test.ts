import { afterEach, beforeEach, vi } from 'vitest';
import { ApiError, setFatherTokenSource } from '../../lib/api';
import { createFatherSession, PinCancelledError } from './fatherSession';
import { createTestServer } from './testServer';

let server: ReturnType<typeof createTestServer>;
let session: ReturnType<typeof createFatherSession>;

beforeEach(async () => {
  server = createTestServer();
  vi.stubGlobal('fetch', server.fetch);
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  session = createFatherSession();
  setFatherTokenSource(() => session.getState().token);
  await session.enter('1234');
});
afterEach(() => {
  setFatherTokenSource(() => null);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const LIST = '/api/father/activities';
const asking = () => vi.waitFor(() => expect(session.getState().asking).toBe(true));

it('several requests failing with 401 share one PIN question, and each is sent once more', async () => {
  server.expireSessions();
  const opened = vi.fn();
  let before = false;
  session.subscribe(() => {
    const now = session.getState().asking;
    if (now && !before) opened();
    before = now;
  });
  const all = Promise.all([session.call(LIST), session.call(LIST), session.call(LIST)]);
  await asking();
  expect(await session.enter('1234')).toBe('ok');
  await all;
  expect(opened).toHaveBeenCalledTimes(1);
  expect(server.callsTo(`GET ${LIST}`)).toHaveLength(6);
});

it('a late 401 for the old token is retried with the fresh one without asking again', async () => {
  server.expireSessions();
  server.script[`GET ${LIST}`] = ['hold'];
  const late = session.call(LIST);
  await vi.waitFor(() => expect(server.callsTo(`GET ${LIST}`)).toHaveLength(1));
  const releaseLate = server.release;
  const first = session.call(LIST);
  await asking();
  await session.enter('1234');
  await first;
  releaseLate();
  await expect(late).resolves.toMatchObject({ items: [] });
  expect(session.getState().asking).toBe(false);
});

it('cancelling rejects every waiting request', async () => {
  server.expireSessions();
  const all = Promise.allSettled([session.call(LIST), session.call(LIST)]);
  await asking();
  session.cancelPin();
  for (const result of await all) expect(result).toMatchObject({ status: 'rejected', reason: expect.any(PinCancelledError) });
});

it('reports wrong and locked PINs, and throws anything else', async () => {
  server.script['POST /api/father/session'] = [
    new Response(JSON.stringify({ error: 'locked', retryAfterSec: 30 }), { status: 423, headers: { 'Content-Type': 'application/json' } }),
  ];
  expect(await session.enter('1234')).toEqual({ lockedSec: 30 });
  expect(await session.enter('0000')).toEqual({ wrong: 3 });
  server.pin = null;
  await expect(session.enter('1234')).rejects.toBeInstanceOf(ApiError);
});

it('a request without a token asks for nothing and sends nothing', async () => {
  session.exit();
  server.calls.length = 0;
  await expect(session.call(LIST)).rejects.toBeInstanceOf(PinCancelledError);
  expect(session.getState().asking).toBe(false);
  expect(server.calls).toHaveLength(0);
});

it('a second 401 after Dad cancelled the question does not open it again', async () => {
  server.expireSessions();
  server.script[`GET ${LIST}`] = ['hold'];
  const slow = Promise.allSettled([session.call(LIST)]);
  await vi.waitFor(() => expect(server.callsTo(`GET ${LIST}`)).toHaveLength(1));
  const releaseSlow = server.release;
  const quick = Promise.allSettled([session.call(LIST)]);
  await asking();
  session.cancelPin();
  releaseSlow();
  for (const [result] of [await slow, await quick]) {
    expect(result).toMatchObject({ status: 'rejected', reason: expect.any(PinCancelledError) });
  }
  expect(session.getState().asking).toBe(false);
});
