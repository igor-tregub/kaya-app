import { type APIRequestContext, expect, test } from '@playwright/test';
import { toIsoDate } from '../shared/dates';
import type { WordProgress } from '../shared/quiz';
import type { AppState } from '../shared/types';
import { art, button, openGame, playQuiz, recordEnglish } from './kaya';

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
  await playQuiz(page, 3, { afterSave: true });

  // The doll, the tree and her answers are saved on the iPad, and sent when the internet is back.
  const answered = async () => {
    const progress = (await (await request.get('/api/quiz/progress')).json()) as WordProgress[];
    return progress.reduce((sum, word) => sum + word.correctCount + word.wrongCount, 0);
  };
  const before = await answered();
  await context.setOffline(true);
  await openGame(page, 'Dress up');
  await page.getByRole('radio', { name: 'crown', exact: true }).tap();
  await button(page, /Save/).tap();
  await playQuiz(page, 3, { afterSave: true });
  await expect(art(page, 'crown')).toBeVisible();
  await openGame(page, 'Tree');
  await page.getByRole('tab', { name: 'Ornaments' }).tap();
  await button(page, 'pizza').tap();
  await button(page, /Save/).tap();
  await playQuiz(page, 3, { afterSave: true });
  await expect(art(page, 'pizza')).toBeVisible();
  await expect(page.getByText(/No internet|Something went wrong/)).toHaveCount(0);

  await page.reload();
  await expect(art(page, 'crown')).toBeVisible();
  await expect(art(page, 'pizza')).toBeVisible();
  expect((await state()).character.hat).not.toBe('crown');

  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event('online')));
  await expect.poll(async () => (await state()).character.hat).toBe('crown');
  await expect.poll(async () => (await state()).tree.hanging.map((item) => (item.kind === 'ornament' ? item.ornament : item.kind))).toEqual(['pizza']);
  await expect.poll(answered).toBe(before + 6);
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
