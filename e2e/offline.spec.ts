import { type APIRequestContext, expect, test } from '@playwright/test';
import { toIsoDate } from '../shared/dates';
import type { AppState } from '../shared/types';
import { art, button, openGame, recordEnglish } from './kaya';

const today = () => toIsoDate(new Date());

/** A goal, and today's quiz is done. */
async function prepare(request: APIRequestContext) {
  const ok = async (answer: ReturnType<APIRequestContext['post']>) => {
    const response = await answer;
    expect(response.ok(), `${response.url()} ${response.status()}`).toBe(true);
    return response;
  };
  await ok(request.post('/api/father/pin/setup', { data: { pin: '1234' } }));
  const { token } = (await (await ok(request.post('/api/father/session', { data: { pin: '1234' } }))).json()) as { token: string };
  await ok(request.put('/api/father/goal', { data: { name: 'Lego', cost: 30 }, headers: { 'X-Father-Token': token } }));
  await ok(request.post('/api/quiz/daily-complete', { data: { date: today() } }));
}

test('a day without internet', async ({ page, context, request }) => {
  await prepare(request);
  const state = async () => (await (await request.get(`/api/state?today=${today()}`)).json()) as AppState;

  await page.goto('/');
  await expect(page.getByText('0 / 30 ⭐')).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));

  await context.setOffline(true);
  await recordEnglish(page);
  await expect(page.getByRole('alert')).toContainText('No internet.');
  await expect(button(page, /Try again/).first()).toBeVisible();

  // Closed and opened again: home as last seen.
  await page.reload();
  await expect(page.getByText('0 / 30 ⭐')).toBeVisible();
  await expect(page.getByText('Lego')).toBeVisible();
  await expect(page.getByRole('alert')).toContainText('Not saved yet.');
  await expect(page.getByTestId('scene-doll')).toBeVisible();
  
  // A game she has never opened, with pictures she has never seen.
  await openGame(page, 'Dress up');
  await page.getByRole('tab', { name: 'Dresses' }).tap();
  await page.getByRole('radio').nth(1).tap();
  const broken = await page.evaluate(async () => {
    const pictures = [...document.querySelectorAll('image')].map((image) => image.getAttribute('href')!);
    const answers = await Promise.all(pictures.map((src) => fetch(src).then((r) => r.ok, () => false)));
    return { count: pictures.length, broken: pictures.filter((_, i) => !answers[i]) };
  });
  expect(broken.count).toBeGreaterThan(12);
  expect(broken.broken).toEqual([]);
  await expect(art(page, 'santa-hat').first()).toBeVisible();

  await button(page, 'Home').tap();
  await button(page, /don.t save/i).tap();
  expect((await state()).recent).toHaveLength(0);

  await context.setOffline(false);
  await button(page, /Try again/).tap();
  await expect(page.getByText('Saved! ⭐ +2')).toBeVisible();
  const { recent, balance } = await state();
  expect(recent).toHaveLength(1);
  expect(balance).toBe(2);
});

test('the login pages always come from the server', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  // A page of the app would be 200 and HTML, out of the device's store.
  const answer = await page.goto('/api/not-there');
  expect(answer!.status()).toBe(404);
  expect(answer!.fromServiceWorker()).toBe(false);
  expect((await page.goto('/dad/goal'))!.fromServiceWorker()).toBe(true);
});
