import { expect, test } from '@playwright/test';
import { art, button, openGame, playQuiz, recordEnglish } from './kaya';

test('a first day with Kaya', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(String(error)));
  await page.goto('/');

  // Dad chooses a PIN and a goal, while the daily quiz waits.
  await expect(page.getByText('Word time!')).toBeVisible();
  await button(page, 'Dad').tap();
  const pad = page.getByRole('dialog', { name: 'Dad mode' });
  for (const prompt of ['Choose a 4-digit PIN', 'Enter the PIN again']) {
    await expect(pad.getByText(prompt)).toBeVisible();
    for (const digit of '1234') await button(pad, digit).tap();
    await button(pad, 'OK').tap();
  }
  await page.getByRole('link', { name: /Goal/ }).tap();
  await page.getByLabel('What is the present?').fill('Lego');
  await page.getByLabel('How many points?').fill('3');
  await button(page, 'Save goal').tap();
  await expect(page.getByRole('status')).toContainText('Saved!');
  await button(page, 'Done').tap();

  await playQuiz(page, 10);
  await expect(page.getByText('0 / 3 ⭐')).toBeVisible();

  await recordEnglish(page);
  await expect(page.getByText('Saved! ⭐ +2')).toBeVisible();
  await playQuiz(page, 3);
  await expect(page.getByText('2 / 3 ⭐')).toBeVisible();

  await openGame(page, 'Dress up');
  await page.getByRole('radio', { name: 'crown', exact: true }).tap();
  await button(page, /Save/).tap();
  await playQuiz(page, 3);
  await expect(art(page, 'crown')).toBeVisible();

  await openGame(page, 'Tree');
  await page.getByRole('tab', { name: 'Ornaments' }).tap();
  await button(page, 'pizza').tap();
  await button(page, /Save/).tap();
  await playQuiz(page, 3);
  await expect(art(page, 'pizza')).toBeVisible();

  await page.reload();
  await expect(page.getByText('2 / 3 ⭐')).toBeVisible();
  await expect(art(page, 'crown')).toBeVisible();
  await expect(art(page, 'pizza')).toBeVisible();
  expect(problems).toEqual([]);
});
