import type { AppState, Character } from '../../shared/types';
import { STARTER_OUTFIT } from '../../shared/character';
import { api, ENGLISH, json, jsonBody, postActivity, TODAY, useTestDay } from '../test/helpers';

useTestDay();

const put = (character: unknown) => api('/api/character', jsonBody('PUT', character));
const state = async () => json<AppState>(await api(`/api/state?today=${TODAY}`));

const nothing: Character = { hat: null, glasses: null, dress: null, shoes: null };
const dressed: Character = { hat: 'crown', glasses: 'round', dress: 'tutu', shoes: 'ballet-shoes' };

it('starts in the winter outfit, then keeps exactly what was saved, also nothing', async () => {
  expect((await state()).character).toEqual(STARTER_OUTFIT);
  const res = await put(dressed);
  expect(res.status).toBe(200);
  expect(await json(res)).toEqual(dressed);
  expect((await state()).character).toEqual(dressed);
  await put(nothing);
  expect((await state()).character).toEqual(nothing);
});

it('stores and returns known fields only', async () => {
  expect(await json(await put({ ...dressed, name: 'x' }))).toEqual(dressed);
  expect((await state()).character).toEqual(dressed);
});

it('keeps the old clothes when the new ones are refused', async () => {
  await put(dressed);
  const unknown = await put({ ...dressed, hat: 'banana' });
  expect(unknown.status).toBe(400);
  expect(await json(unknown)).toEqual({ error: 'unknown_item' });
  const broken = await api('/api/character', { method: 'PUT', body: '{' });
  expect(broken.status).toBe(400);
  expect(await json(broken)).toEqual({ error: 'invalid_body' });
  expect((await state()).character).toEqual(dressed);
});

it('changes neither the points nor the tree nor the daily quiz', async () => {
  await postActivity({ activityTypeId: ENGLISH });
  const before = await state();
  await put(dressed);
  expect(await state()).toEqual({ ...before, character: dressed });
});
