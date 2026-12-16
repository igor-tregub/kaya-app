import type { AppState } from '../../shared/types';
import { EMPTY_TREE, type Tree } from '../../shared/tree';
import { encodePaint, PAINT_PIXELS } from '../../shared/paint';
import { api, ENGLISH, json, jsonBody, postActivity, TODAY, useTestDay } from '../test/helpers';

useTestDay();

const put = (tree: unknown) => api('/api/tree', jsonBody('PUT', tree));
const state = async () => json<AppState>(await api(`/api/state?today=${TODAY}`));

const decorated: Tree = {
  star: 'comet-star',
  hanging: [
    { uid: 'a', kind: 'ornament', ornament: 'pizza', size: 'small', x: 0.5, y: 0.5 },
    { uid: 'b', kind: 'bubble', pattern: 'solid', paint: encodePaint([new Uint8Array(PAINT_PIXELS).fill(4)]), size: 'large', x: 0.4, y: 0.6 },
    { uid: 'c', kind: 'bubble', pattern: 'swirl', paint: null, size: 'large', x: 0.6, y: 0.6 },
  ],
  tinsel: ['tinsel-gold', null, null],
  garland: [null, 'garland-stars', null],
};

it('starts empty, stores the whole tree and can empty it again', async () => {
  expect((await state()).tree).toEqual(EMPTY_TREE);
  const res = await put(decorated);
  expect(res.status).toBe(200);
  expect(await json(res)).toEqual(decorated);
  expect((await state()).tree).toEqual(decorated);
  await put(EMPTY_TREE);
  expect((await state()).tree).toEqual(EMPTY_TREE);
});

it('keeps the old tree when the new one is refused', async () => {
  await put(decorated);
  const res = await put({ ...decorated, star: 'no-such-star' });
  expect(res.status).toBe(400);
  expect(await json(res)).toEqual({ error: 'unknown_item' });
  const broken = await api('/api/tree', { method: 'PUT', body: '{' });
  expect(broken.status).toBe(400);
  expect(await json(broken)).toEqual({ error: 'invalid_body' });
  expect((await state()).tree).toEqual(decorated);
});

it('changes neither the points nor the daily quiz', async () => {
  await postActivity({ activityTypeId: ENGLISH });
  const before = await state();
  await put(decorated);
  expect(await state()).toEqual({ ...before, tree: decorated });
});
