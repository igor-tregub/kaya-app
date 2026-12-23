import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { EMPTY_TREE, type HangingItem, type Tree } from '../shared/tree';
import { setupTestApp, tearDownTestApp } from './features/father/testApp';
import { errorAnswer, offline, type TestServer } from './features/father/testServer';
import { tapRight } from './features/quiz/quizTestKit';
import { stubNoCanvas } from './features/tree/canvasStub';
import { gameDraft } from './features/games/gameDraft';
import * as pictures from './lib/loadPicture';
import { lastState, rememberState } from './state/lastState';
import { makeActivity, makeState } from './test-fixtures';

const bell: HangingItem = { uid: 'u', kind: 'ornament', ornament: 'bell', size: 'large', x: 0.5, y: 0.5 };
const treeWithBell: Tree = { ...EMPTY_TREE, hanging: [bell] };
const NOON = new Date(2026, 11, 11, 12).getTime();

const seen = makeState({
  balance: 12,
  goal: { name: 'Lego', cost: 30 },
  recent: [makeActivity()],
  activityTypes: [{ id: 'at-english', key: 'english', name: 'English', emoji: '📚', kind: 'flat', points: 2, routes: [] }],
  tree: treeWithBell,
});

/** The app opened without internet, home seen an hour ago (or at `at`). */
function openOffline({ path = '/', at = NOON - 3_600_000, state = seen as typeof seen | null } = {}) {
  let online = false;
  const app = setupTestApp();
  const { fetch } = app.server;
  const answer = fetch.getMockImplementation()!;
  fetch.mockImplementation(async (...call) => {
    if (!online) throw offline();
    return answer(...call);
  });
  vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online);
  if (state) rememberState(state, at);
  app.open(path);
  return {
    ...app,
    goOnline(prepare: (server: TestServer) => void = () => {}) {
      prepare(app.server);
      online = true;
      act(() => void window.dispatchEvent(new Event('online')));
    },
  };
}

afterEach(tearDownTestApp);

it('shows home as last seen', async () => {
  openOffline();
  expect(await screen.findByText('Lego')).toBeInTheDocument();
  expect(screen.getByText(/12 \/ 30|12 of 30/)).toBeInTheDocument();
  expect(screen.getByTestId('scene-doll').querySelector('image[href*="santa-hat"]')).toBeInTheDocument();
  expect(document.querySelector('image[href*="/bell"]')).toBeInTheDocument();
  await act(() => vi.advanceTimersByTimeAsync(5000));
  expect(screen.queryByText('No internet')).not.toBeInTheDocument();
});

it.each([
  ['/game/tree', 'tree', 'Ornament box'],
  ['/game/character', 'character', 'Wardrobe'],
] as const)('plays %s and saves it; it arrives when the internet is back', async (path, game, box) => {
  stubNoCanvas();
  const app = openOffline({ path });
  await screen.findByRole('region', { name: box });
  await act(async () => {});
  if (game === 'tree') {
    await app.user.click(screen.getByRole('tab', { name: 'Ornaments' }));
    await app.tap('pizza');
  } else await app.user.click(await screen.findByRole('radio', { name: 'crown' }));
  await app.tap('Save');
  await waitFor(() => expect(screen.queryByRole('region', { name: box })).not.toBeInTheDocument());
  expect(screen.queryByText('No internet.')).not.toBeInTheDocument();
  expect(gameDraft(game).read(seen[game])).toBeNull();
  expect(app.server.callsTo(`PUT /api/${game}`)).toHaveLength(0);

  app.goOnline((server) => (server.tree = treeWithBell));
  await waitFor(() => expect(app.server.callsTo(`PUT /api/${game}`)).toHaveLength(1));
});

it('the daily quiz comes on a new day, can be finished, and is reported later', async () => {
  vi.spyOn(pictures, 'loadPicture').mockResolvedValue(undefined as never);
  vi.spyOn(pictures, 'isPictureLoaded').mockReturnValue(true);
  const app = openOffline({ at: NOON - 24 * 3_600_000 });
  await screen.findByText('Word time!');
  await act(() => vi.advanceTimersByTimeAsync(3000));
  await app.tap(/start/i);
  for (let i = 0; i < 10; i++) {
    tapRight();
    await act(() => vi.advanceTimersByTimeAsync(1600));
  }
  await app.tap(/continue/i);
  expect(await screen.findByText('Lego')).toBeInTheDocument();
  expect(app.server.callsTo('POST /api/quiz/answers')).toHaveLength(0);
  app.goOnline((server) => (server.needsDailyQuiz = true));
  await waitFor(() => expect(app.server.callsTo('POST /api/quiz/daily-complete')).toHaveLength(1));
  expect(screen.queryByText('Word time!')).not.toBeInTheDocument();
  // Her answers count too, each at the time she gave it.
  await waitFor(() => expect(app.server.callsTo('POST /api/quiz/answers')).toHaveLength(10));
  const times = app.server.callsTo('POST /api/quiz/answers').map((c) => (c.body as { at: number }).at);
  expect(times).toEqual([...times].sort((x, y) => x - y));
  expect(times.every((at) => at < Date.now())).toBe(true);
});

it('an answer whose reply was lost is sent again', async () => {
  vi.spyOn(pictures, 'loadPicture').mockResolvedValue(undefined as never);
  vi.spyOn(pictures, 'isPictureLoaded').mockReturnValue(true);
  const app = openOffline({ at: NOON - 24 * 3_600_000 });
  app.goOnline((server) => {
    server.needsDailyQuiz = true;
    server.script['POST /api/quiz/answers'] = ['lost answer'];
  });
  await screen.findByText('Word time!');
  await act(() => vi.advanceTimersByTimeAsync(3000));
  await app.tap(/start/i);
  tapRight();
  await waitFor(() => expect(app.server.callsTo('POST /api/quiz/answers')).toHaveLength(1));
  act(() => void window.dispatchEvent(new Event('online')));
  await waitFor(() => expect(app.server.callsTo('POST /api/quiz/answers')).toHaveLength(2));
  const [first, again] = app.server.callsTo('POST /api/quiz/answers').map((c) => c.body);
  expect(again).toEqual(first);
});

it('the daily quiz also comes when the app was left open overnight', async () => {
  const app = openOffline();
  await screen.findByText('Lego');
  app.hide();
  vi.setSystemTime(NOON + 20 * 3_600_000);
  app.hide(false);
  expect(await screen.findByText('Word time!')).toBeInTheDocument();
});

it('the fresh state replaces it when the internet comes back, and is remembered', async () => {
  const app = openOffline();
  await screen.findByText('Lego');
  app.goOnline((server) => (server.goal = { name: 'Skates', cost: 50 }));
  expect(await screen.findByText('Skates')).toBeInTheDocument();
  expect(screen.queryByText('Lego')).not.toBeInTheDocument();
  expect(app.server.callsTo('GET /api/state')).toHaveLength(1);
  expect(lastState()!.state.goal).toEqual({ name: 'Skates', cost: 50 });
});

it('without one: "No internet"', async () => {
  openOffline({ state: null });
  expect(await screen.findByText('No internet', undefined, { timeout: 5000 })).toBeInTheDocument();
});

it('an expired login asks Dad to sign in, also over a remembered home', async () => {
  const app = setupTestApp((server) => (server.script['GET /api/state'] = [errorAnswer(401, 'access_required')]));
  rememberState(seen, NOON - 1000);
  app.open();
  expect(await screen.findByText('Ask Dad to sign in')).toBeInTheDocument();
});

/** Lets the fresh state arrive, and the screen follow. */
async function arrival(server: TestServer) {
  act(() => server.release());
  await waitFor(() => expect(lastState()!.at).toBeGreaterThanOrEqual(NOON));
  await act(async () => {});
}

/** The app opened with internet, home remembered from before; the fresh state is still on its way. */
function openSlowly(path: string, prepare: (server: TestServer) => void, store = () => {}) {
  const app = setupTestApp((server) => {
    prepare(server);
    server.script['GET /api/state'] = ['hold'];
  });
  rememberState(seen, NOON - 3_600_000);
  store();
  app.open(path);
  return { ...app, arrives: () => arrival(app.server) };
}
const pizza: HangingItem = { ...bell, uid: 'phone', ornament: 'pizza' };
const hangs = () => within(screen.getByRole('group', { name: 'On the tree' })).queryAllByRole('button').map((b) => b.getAttribute('aria-label'));

describe('a game opened before the fresh state is here', () => {
  it('goes on from the tree saved on another device', async () => {
    stubNoCanvas();
    const app = openSlowly('/game/tree', (server) => (server.tree = { ...EMPTY_TREE, hanging: [bell, pizza] }));
    await screen.findByRole('region', { name: 'Ornament box' });
    expect(hangs()).toEqual(['large bell']);
    await app.arrives();
    expect(hangs()).toEqual(['large bell', 'large pizza']);
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  });

  it('keeps what she has begun', async () => {
    stubNoCanvas();
    const app = openSlowly('/game/tree', (server) => (server.tree = { ...EMPTY_TREE, hanging: [pizza] }));
    await screen.findByRole('region', { name: 'Ornament box' });
    await app.user.click(screen.getByRole('tab', { name: 'Ornaments' }));
    await app.tap('angel');
    await app.arrives();
    expect(hangs()).toEqual(['large bell', 'large angel']);
  });
});

it('tries again by itself while the internet is away without the iPad noticing', async () => {
  const app = setupTestApp((server) => {
    server.goal = { name: 'Skates', cost: 50 };
    server.script['GET /api/state'] = [offline(), offline(), offline()];
  });
  rememberState(seen, NOON - 1000);
  app.open();
  await screen.findByText('Lego');
  await act(() => vi.advanceTimersByTimeAsync(5000));
  expect(screen.getByText('Lego')).toBeInTheDocument();
  await act(() => vi.advanceTimersByTimeAsync(31_000));
  expect(await screen.findByText('Skates')).toBeInTheDocument();
  const asked = app.server.callsTo('GET /api/state').length;
  await act(() => vi.advanceTimersByTimeAsync(90_000));
  expect(app.server.callsTo('GET /api/state')).toHaveLength(asked);
});

it.each([
  ['yesterday', NOON - 24 * 3_600_000],
  ['this morning', NOON - 3_600_000],
])('a daily quiz done on another device does not flash up from a home of %s', async (_, at) => {
  const app = setupTestApp((server) => (server.script['GET /api/state'] = ['hold']));
  rememberState({ ...seen, needsDailyQuiz: true }, at);
  app.open();
  await screen.findByText('Lego');
  expect(screen.queryByText('Word time!')).not.toBeInTheDocument();
  await arrival(app.server);
  expect(screen.queryByText('Word time!')).not.toBeInTheDocument();
});
