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

describe('the time of an answer', () => {
  const NOON = Date.parse(`${TODAY}T12:00:00Z`);
  const at = (wordId: string, time: number, correct = true) =>
    api('/api/quiz/answers', jsonBody('POST', { wordId, correct, at: time }));

  it('is the one she answered at, when it was sent later', async () => {
    const earlier = NOON - 3_600_000;
    await at('dog', earlier - 2);
    await at('dog', earlier - 1);
    expect(await json<WordProgress>(await at('dog', earlier))).toMatchObject({ streak: 3, masteredAt: earlier });
  });

  it('is never later than the server', async () => {
    await at('cat', NOON - 2);
    await at('cat', NOON - 1);
    expect(await json<WordProgress>(await at('cat', NOON + 3_600_000))).toMatchObject({ masteredAt: NOON });
  });

  it('counts the same answer sent twice once', async () => {
    await at('dog', NOON - 10);
    await at('dog', NOON - 10);
    expect(await progress()).toMatchObject([{ wordId: 'dog', correctCount: 1, streak: 1 }]);
    await at('dog', NOON - 5, false);
    expect(await progress()).toMatchObject([{ wordId: 'dog', correctCount: 1, wrongCount: 1 }]);
  });

  it('is refused when it is not a time', async () => {
    expect((await at('dog', -1)).status).toBe(400);
    expect((await api('/api/quiz/answers', jsonBody('POST', { wordId: 'dog', correct: true, at: 'noon' }))).status).toBe(400);
  });
});
