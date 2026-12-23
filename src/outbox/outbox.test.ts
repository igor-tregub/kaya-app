import { afterEach, beforeEach, vi } from 'vitest';
import type { Character } from '../../shared/character';
import { EMPTY_TREE, type Tree } from '../../shared/tree';
import { ApiError, OfflineError, SignInError } from '../lib/api';
import { createOutbox, type NewEntry, OUTBOX_KEY, type OutboxEntry } from './outbox';

const doll = (hat: string | null): Character => ({ hat, glasses: null, dress: null, shoes: null }) as Character;
const tree = (star: string | null): Tree => ({ ...EMPTY_TREE, star }) as Tree;
const CROWN = doll('crown');
const SANTA = doll('santa-hat');

type Sent = NewEntry;
function setup(answer: (entry: OutboxEntry) => Promise<unknown> = () => Promise.resolve()) {
  const sent: Sent[] = [];
  const send = vi.fn(async (entry: OutboxEntry) => {
    const { id: _, ...rest } = entry;
    await answer(entry);
    sent.push(rest as Sent);
  });
  return { outbox: createOutbox({ send }), sent, send };
}
const offline = () => Promise.reject(new OfflineError());

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

it('keeps what was added when the app is opened again', async () => {
  const { outbox } = setup(offline);
  outbox.add({ kind: 'character', value: CROWN });
  outbox.add({ kind: 'answer', wordId: 'dog', correct: true, at: 5 });
  await outbox.flush();
  const again = setup().outbox;
  expect(again.waiting('character')).toEqual(CROWN);
  expect(again.answers()).toMatchObject([{ wordId: 'dog', correct: true, at: 5 }]);
});

it('keeps only the newest doll', async () => {
  const { outbox, sent } = setup(offline);
  outbox.add({ kind: 'character', value: CROWN });
  outbox.add({ kind: 'character', value: SANTA });
  expect(outbox.waiting('character')).toEqual(SANTA);
  const online = setup();
  await online.outbox.flush();
  expect(online.sent).toEqual([{ kind: 'character', value: SANTA }]);
  expect(sent).toEqual([]);
});

it('keeps the first base when a newer tree replaces a waiting one', async () => {
  const { outbox } = setup(offline);
  outbox.add({ kind: 'tree', base: tree(null), value: tree('comet-star') });
  outbox.add({
    kind: 'tree',
    base: tree('comet-star'),
    value: tree('snowflake-star'),
  });
  const online = setup();
  await online.outbox.flush();
  expect(online.sent).toEqual([{ kind: 'tree', base: tree(null), value: tree('snowflake-star'), tried: [tree('comet-star')] }]);
});

it('sends in order and is empty afterwards', async () => {
  const { outbox, sent } = setup(offline);
  outbox.add({ kind: 'answer', wordId: 'a', correct: true, at: 1 });
  outbox.add({ kind: 'character', value: CROWN });
  outbox.add({ kind: 'answer', wordId: 'b', correct: false, at: 2 });
  await outbox.flush();
  expect(sent).toEqual([]);
  const online = setup();
  await online.outbox.flush();
  expect(online.sent.map((e) => e.kind)).toEqual(['answer', 'character', 'answer']);
  expect(online.outbox.answers()).toEqual([]);
  expect(online.outbox.waiting('character')).toBeNull();
  expect(setup().outbox.answers()).toEqual([]);
});

it('stops at the first that cannot go, without internet, login or server', async () => {
  for (const error of [new OfflineError(), new SignInError(), new ApiError(503, 'unknown')]) {
    localStorage.clear();
    const { outbox, send } = setup(() => Promise.reject(error));
    outbox.add({ kind: 'answer', wordId: 'a', correct: true, at: 1 });
    outbox.add({ kind: 'answer', wordId: 'b', correct: true, at: 2 });
    await outbox.flush();
    expect(send.mock.calls.length).toBeGreaterThan(0);
    expect(send.mock.calls.every(([e]) => (e as { wordId: string }).wordId === 'a')).toBe(true);
    expect(outbox.answers()).toHaveLength(2);
  }
});

it('drops one our API refuses, and goes on with the rest', async () => {
  const { outbox, sent } = setup((entry) =>
    entry.kind === 'answer' && entry.wordId === 'b'
      ? Promise.reject(new ApiError(400, 'unknown_word'))
      : Promise.resolve(),
  );
  outbox.add({ kind: 'answer', wordId: 'a', correct: true, at: 1 });
  outbox.add({ kind: 'answer', wordId: 'b', correct: true, at: 2 });
  outbox.add({ kind: 'answer', wordId: 'c', correct: true, at: 3 });
  await outbox.flush();
  expect(sent.map((e) => (e.kind === 'answer' ? e.wordId : null))).toEqual(['a', 'c']);
  expect(outbox.answers()).toEqual([]);
});

it('sends each once when asked twice at the same time, also what was added meanwhile', async () => {
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  const { outbox, send } = setup((entry) => (entry.kind === 'character' ? held : Promise.resolve()));
  outbox.add({ kind: 'character', value: CROWN });
  const first = outbox.flush();
  const second = outbox.flush();
  outbox.add({ kind: 'answer', wordId: 'a', correct: true, at: 1 });
  release();
  await Promise.all([first, second]);
  await vi.waitFor(() => expect(outbox.answers()).toEqual([]));
  expect(send.mock.calls.map(([e]) => e.kind)).toEqual(['character', 'answer']);
});

it('leaves out what it cannot read', () => {
  localStorage.setItem(OUTBOX_KEY, '{broken');
  expect(setup().outbox.answers()).toEqual([]);
  localStorage.setItem(
    OUTBOX_KEY,
    JSON.stringify({
      v: 2,
      entries: [{ id: '1', kind: 'answer', wordId: 'a', correct: true, at: 1 }],
    }),
  );
  expect(setup().outbox.answers()).toEqual([]);
  localStorage.setItem(
    OUTBOX_KEY,
    JSON.stringify({
      v: 1,
      entries: [
        {
          id: '1',
          kind: 'tree',
          base: tree(null),
          value: { star: 'not-a-star' },
        },
        { id: '2', kind: 'character', value: { hat: 42 } },
        { id: '3', kind: 'answer', wordId: 'a', correct: 'yes', at: 1 },
        { id: '4', kind: 'answer', wordId: 'b', correct: true, at: 2 },
      ],
    }),
  );
  const { outbox } = setup();
  expect(outbox.waiting('tree')).toBeNull();
  expect(outbox.waiting('character')).toBeNull();
  expect(outbox.answers()).toMatchObject([{ wordId: 'b' }]);
});

it('works in memory when storage is off', async () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('off');
  });
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('off');
  });
  const { outbox, sent } = setup();
  outbox.add({ kind: 'character', value: CROWN });
  await outbox.flush();
  expect(sent).toEqual([{ kind: 'character', value: CROWN }]);
});

it('tells its listeners about every change', async () => {
  const { outbox } = setup(offline);
  const listener = vi.fn();
  outbox.subscribe(listener);
  const before = outbox.version();
  outbox.add({ kind: 'character', value: CROWN });
  expect(listener).toHaveBeenCalled();
  expect(outbox.version()).not.toBe(before);
});

it('keeps what another window of the app has added meanwhile', async () => {
  const a = setup(offline).outbox;
  const b = setup(offline).outbox;
  a.add({ kind: 'character', value: CROWN });
  b.add({ kind: 'answer', wordId: 'dog', correct: true, at: 1 });
  a.add({ kind: 'answer', wordId: 'cat', correct: true, at: 2 });
  await Promise.all([a.flush(), b.flush()]);
  const again = setup();
  expect(again.outbox.waiting('character')).toEqual(CROWN);
  expect(again.outbox.answers().map((e) => e.wordId)).toEqual(['dog', 'cat']);
  await again.outbox.flush();
  expect(again.sent.map((e) => e.kind)).toEqual(['character', 'answer', 'answer']);
});

it('does not send again what another window has sent meanwhile', async () => {
  const a = setup(offline).outbox;
  a.add({ kind: 'answer', wordId: 'dog', correct: true, at: 1 });
  await a.flush();
  const b = setup();
  await b.outbox.flush();
  const online = setup();
  await online.outbox.flush();
  expect(b.sent).toHaveLength(1);
  expect(online.sent).toHaveLength(0);
  expect(a.answers()).toEqual([]);
});

it('keeps a save that holds an item this version does not know, without that item', () => {
  const robot = { uid: 'r', kind: 'ornament', ornament: 'robot', size: 'large', x: 0.5, y: 0.6 };
  const withRobot = { ...EMPTY_TREE, hanging: [robot] };
  localStorage.setItem(
    OUTBOX_KEY,
    JSON.stringify({
      v: 1,
      entries: [
        { id: '1', kind: 'tree', base: withRobot, value: { ...withRobot, star: 'comet-star' } },
        { id: '2', kind: 'character', value: { ...CROWN, glasses: 'glasses-of-tomorrow' } },
      ],
    }),
  );
  const { outbox } = setup();
  expect(outbox.waiting('tree')).toEqual(tree('comet-star'));
  expect(outbox.waiting('character')).toEqual(CROWN);
});
