import { fireEvent, screen, within } from '@testing-library/react';
import { playableWords, promptFor, type QuizWord, type WordEntry } from '../../../shared/quiz';
import wordsJson from '../../../shared/words.json';

// What Kaya sees and does in the quiz, for tests.

const words = playableWords(wordsJson as WordEntry[]);

export const cards = () => within(screen.getByRole('group')).getAllByRole('button');
export const visibleWords = () => [...document.querySelectorAll('[data-word]')].map((e) => e.textContent);
export const litBulbs = () => document.querySelectorAll('[data-lit="true"]').length;
export const bulbCount = () => document.querySelectorAll('[data-lit]').length;
export const signText = () => screen.getByTestId('quiz-sign-text').textContent;

/** The word the sign asks for, among the four cards. */
export function askedWord(): QuizWord {
  const names = cards().map((c) => c.getAttribute('aria-label'));
  const hit = words.find((w) => promptFor(w) === signText() && names.includes(w.word));
  if (!hit) throw new Error(`no card fits "${signText()}"`);
  return hit;
}
export const rightCard = () => cards().find((c) => c.getAttribute('aria-label') === askedWord().word)!;
export const wrongCard = () => cards().find((c) => c.getAttribute('aria-label') !== askedWord().word)!;
export const tapRight = () => fireEvent.click(rightCard());
