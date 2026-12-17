import { expect, type Locator, type Page } from '@playwright/test';
import { playableWords, promptFor, type WordEntry } from '../shared/quiz';
import wordsJson from '../shared/words.json' with { type: 'json' };

// What Kaya sees and does, for the end-to-end tests.

const words = playableWords(wordsJson as WordEntry[]);

export const button = (on: Page | Locator, name: string | RegExp) => on.getByRole('button', { name, exact: typeof name === 'string' });

/** Answers the word on the sign by its picture, as she does. */
export async function answerRight(page: Page): Promise<void> {
  const sign = await page.getByTestId('quiz-sign-text').innerText();
  const cards = page.getByRole('group').getByRole('button');
  await expect(cards).toHaveCount(4);
  const pictures = await cards.locator('img').evaluateAll((images) => images.map((image) => image.getAttribute('src')));
  const right = pictures.findIndex((src) => words.some((word) => word.image === src && promptFor(word) === sign));
  expect(right, `a picture for "${sign}" among ${pictures.join(', ')}`).toBeGreaterThanOrEqual(0);
  await cards.nth(right).tap();
}

/** The quiz to "Continue". After a save it asks at once; otherwise "Start" comes first. */
export async function playQuiz(page: Page, questions: number, { afterSave = false } = {}): Promise<void> {
  if (!afterSave) await button(page, /^Start/).tap();
  const lit = page.locator('[data-lit="true"]');
  for (let i = 1; i <= questions; i++) {
    // The next question comes by itself: wait until nothing is answered yet.
    await expect(page.locator('[data-state="idle"]')).toHaveCount(4);
    await answerRight(page);
    await expect(lit).toHaveCount(i);
  }
  await button(page, /^Continue/).tap();
}

export async function recordEnglish(page: Page): Promise<void> {
  await button(page, /Add activity/).tap();
  const sheet = page.getByRole('dialog');
  await button(sheet, /English/).tap();
  await button(sheet, /^Save/).tap();
}

/** By the button in the corner; the doll and the tree are buttons, too. */
export const openGame = (page: Page, name: 'Dress up' | 'Tree') => button(page.getByRole('navigation', { name: 'Games' }), name).tap();

/** What hangs on the tree and what she wears, by the names of their pictures. */
export const art = (page: Page, file: string) => page.locator(`image[href$="/${file}.svg"]`);
