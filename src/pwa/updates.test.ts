import { vi } from 'vitest';
import { createUpdates } from './updates';

function setup() {
  let time = 100_000;
  let options!: Parameters<Parameters<typeof createUpdates>[0]['register']>[0];
  const takeOver = vi.fn(async () => {});
  const reloadAfter = vi.fn();
  const updates = createUpdates({
    register: (given) => {
      options = given;
      return takeOver;
    },
    now: () => time,
    reloadAfter,
  });
  const registered = (update: () => Promise<unknown>) =>
    options!.onRegisteredSW!('/sw.js', { update } as unknown as ServiceWorkerRegistration);
  return { updates, takeOver, reloadAfter, registered, arrive: () => options!.onNeedRefresh!(), wait: (ms: number) => (time += ms) };
}

it('may start a waiting version just after the app was opened', () => {
  const { updates, arrive, wait } = setup();
  expect(updates.mayStart(true)).toBe(false);
  wait(2000);
  arrive();
  expect(updates.waiting()).toBe(true);
  expect(updates.mayStart(true)).toBe(true);
});

it('does not start it when she is busy, has touched the app, or opened it a while ago', () => {
  const busy = setup();
  busy.arrive();
  expect(busy.updates.mayStart(false)).toBe(false);

  const touched = setup();
  touched.arrive();
  touched.updates.touched();
  expect(touched.updates.mayStart(true)).toBe(false);

  const late = setup();
  late.wait(10_001);
  late.arrive();
  expect(late.updates.mayStart(true)).toBe(false);
});

it('may start it when the app is opened again', () => {
  const { updates, arrive, wait } = setup();
  updates.touched();
  arrive();
  wait(60_000);
  updates.opened();
  expect(updates.mayStart(true)).toBe(true);
});

it('tells its listeners when a version arrives', () => {
  const { updates, arrive } = setup();
  const listener = vi.fn();
  const stop = updates.subscribe(listener);
  arrive();
  expect(listener).toHaveBeenCalledTimes(1);
  stop();
  arrive();
  expect(listener).toHaveBeenCalledTimes(1);
});

it('starts it once, and loads the page again when it has taken over', () => {
  const { updates, takeOver, reloadAfter, arrive } = setup();
  updates.start();
  expect(takeOver).not.toHaveBeenCalled();
  arrive();
  updates.start();
  updates.start();
  expect(reloadAfter).toHaveBeenCalledTimes(1);
  expect(takeOver).toHaveBeenCalledTimes(1);
  expect(updates.mayStart(true)).toBe(false);
});

it('looks for a new version, and does not mind being offline', async () => {
  const { updates, registered } = setup();
  updates.check();
  const update = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
  registered(update);
  updates.check();
  expect(update).toHaveBeenCalledTimes(1);
  // An unhandled rejection would fail the test run.
  await Promise.resolve();
});
