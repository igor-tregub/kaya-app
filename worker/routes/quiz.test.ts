import type { WordProgress } from '../../shared/quiz';
import type { AppState } from '../../shared/types';
import { api, ENGLISH, json, jsonBody, postActivity, TODAY, useTestDay } from '../test/helpers';

useTestDay();

const answer = (wordId: unknown, correct: unknown = true) =>
  api('/api/quiz/answers', jsonBody('POST', { wordId, correct }));
const complete = (date: unknown) => api('/api/quiz/daily-complete', jsonBody('POST', { date }));
const state = async (today = TODAY) => json<AppState>(await api(`/api/state?today=${today}`));
const progress = async () => json<WordProgress[]>(await api('/api/quiz/progress'));

it('masters a word after three right answers and keeps it mastered after a wrong one', async () => {
  expect(await progress()).toEqual([]);
  await answer('dog');
  await answer('dog');
  expect((await state()).wordsMastered).toBe(0);
  const third = await json<WordProgress>(await answer('dog'));
  expect(third).toEqual({
    wordId: 'dog', streak: 3, correctCount: 3, wrongCount: 0, masteredAt: Date.parse(`${TODAY}T12:00:00Z`),
  });
  expect((await state()).wordsMastered).toBe(1);

  expect(await json(await answer('dog', false))).toMatchObject({ streak: 0, wrongCount: 1 });
  expect((await state()).wordsMastered).toBe(1);
  expect(await progress()).toEqual([{ ...third, streak: 0, wrongCount: 1 }]);
});

it('refuses unknown words and broken bodies', async () => {
  const res = await answer('no-such-word');
  expect(res.status).toBe(400);
  expect(await json(res)).toEqual({ error: 'unknown_word' });
  expect((await answer('dog', 'yes')).status).toBe(400);
  expect((await answer(7)).status).toBe(400);
  expect(await progress()).toEqual([]);
});

it('marks the daily quiz done for that date only', async () => {
  expect((await complete(TODAY)).status).toBe(204);
  expect((await state()).needsDailyQuiz).toBe(false);
  expect((await state('2026-12-12')).needsDailyQuiz).toBe(true);
});

it('a late answer for yesterday does not undo today', async () => {
  await complete(TODAY);
  expect((await complete('2026-12-10')).status).toBe(204);
  expect((await state()).needsDailyQuiz).toBe(false);
});

it('a day finished under a date one ahead does not make today due again', async () => {
  await complete('2026-12-12');
  expect((await state()).needsDailyQuiz).toBe(false);
  expect((await complete(TODAY)).status).toBe(204);
  expect((await state('2026-12-12')).needsDailyQuiz).toBe(false);
});

it.each(['2026-12-08', '2026-12-14', '2026-02-30', 'today'])('refuses the daily date %s', async (date) => {
  const res = await complete(date);
  expect(res.status).toBe(400);
  expect((await state()).needsDailyQuiz).toBe(true);
});

it('never changes the balance', async () => {
  await postActivity({ activityTypeId: ENGLISH });
  const { balance } = await state();
  await answer('dog');
  await answer('cat', false);
  await complete(TODAY);
  expect((await state()).balance).toBe(balance);
});
