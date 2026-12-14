import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { afterEach, beforeEach, vi } from 'vitest';
import type { ActivityDto, ActivityTypeDto } from '../../../shared/types';
import { App } from '../../App';
import { REQUEST_TIMEOUT_MS, resetSignInRequired } from '../../lib/api';
import { makeActivity, makeState } from '../../test-fixtures';
import { STORAGE_KEY } from './pendingSave';

// The whole app (providers, router, home, sheet, toasts) against a fake server that can store and then lose its answer.

const english: ActivityTypeDto = {
  id: 'at-english', key: 'english', name: 'English', emoji: '📚', kind: 'flat', points: 2, routes: [],
};
const climbing: ActivityTypeDto = {
  id: 'at-climbing', key: 'climbing', name: 'Climbing', emoji: '🧗', kind: 'routes', points: null,
  routes: [
    { id: 'rt-frog', name: 'Frog', points: 1, perRoutes: 1, archived: false },
    { id: 'rt-4b', name: '4b', points: 2, perRoutes: 1, archived: false },
  ],
};

type Body = { clientId: string; activityTypeId: string; date: string; routes?: { routeTypeId: string; count: number }[] };
type Outcome =
  | 'ok' | 'hold' | 'lost answer' | 'offline' | 'timeout' | '500, nothing stored' | '500 after storing'
  | 'broken body' | 'not a record' | '4xx without our code' | 'sign in' | 'login page' | 'refuse' | 'refuse date';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const server = {
  records: new Map<string, ActivityDto>(),
  bodies: [] as Body[],
  /** One per POST, in order; then 'ok'. */
  script: [] as Outcome[],
  types: [english, climbing],
  stateNeedsSignIn: false,
  release: (() => {}) as () => void,

  store(body: Body): Response {
    const existing = server.records.get(body.clientId);
    if (existing) return json(200, existing);
    const record = makeActivity({
      id: `record-${server.records.size + 1}`,
      activityTypeId: body.activityTypeId,
      date: body.date,
      points: body.routes?.reduce((sum, r) => sum + r.count, 0) ?? 2,
    });
    server.records.set(body.clientId, record);
    return json(201, record);
  },

  async post(body: Body, signal: AbortSignal): Promise<Response> {
    server.bodies.push(body);
    const outcome = server.script.shift() ?? 'ok';
    switch (outcome) {
      case 'ok':
        return server.store(body);
      case 'hold':
        await new Promise<void>((resolve) => (server.release = resolve));
        return server.store(body);
      case 'lost answer':
        server.store(body);
        throw new TypeError('Load failed');
      case 'offline':
        throw new TypeError('Failed to fetch');
      case 'timeout':
        server.store(body);
        return new Promise((_, reject) =>
          signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError'))),
        );
      case '500, nothing stored':
        return json(500, { error: 'internal' });
      case '500 after storing':
        server.store(body);
        return json(500, { error: 'internal' });
      case 'broken body':
        server.store(body);
        return new Response('{"id": "rec', { status: 201, headers: { 'Content-Type': 'application/json' } });
      case 'not a record':
        server.store(body);
        return json(200, {});
      case '4xx without our code':
        server.store(body);
        return new Response('<h1>Too many requests</h1>', { status: 429, headers: { 'Content-Type': 'text/html' } });
      case 'sign in':
        return json(403, { error: 'access_denied' });
      case 'login page':
        return new Response('<html>', { status: 200, headers: { 'Content-Type': 'text/html' } });
      // Like the real server, a known clientId is answered before anything can be refused.
      case 'refuse':
        return server.records.has(body.clientId) ? server.store(body) : json(400, { error: 'invalid_route' });
      case 'refuse date':
        return server.records.has(body.clientId) ? server.store(body) : json(400, { error: 'invalid_date' });
    }
  },
};

const fetchMock = vi.fn((url: string, init: RequestInit) => {
  if (url === '/api/activities') return server.post(JSON.parse(init.body as string) as Body, init.signal!);
  if (server.stateNeedsSignIn) return Promise.resolve(json(403, { error: 'access_denied' }));
  return Promise.resolve(json(200, makeState({ activityTypes: server.types, balance: 5 })));
});

let user: ReturnType<typeof userEvent.setup>;
let app: ReturnType<typeof render>;

const start = () => {
  app = render(<StrictMode><App /></StrictMode>);
};
/** A page load: memory is gone, only localStorage stays. */
function reload() {
  app.unmount();
  resetSignInRequired();
  start();
}
const button = (name: string | RegExp) => screen.findByRole('button', { name });
const tap = async (name: string | RegExp) => user.click(await button(name));
const dialog = () => screen.queryByRole('dialog');
const inSheet = (name: string | RegExp) => within(screen.getByRole('dialog')).getByRole('button', { name });
const alert = () => screen.getByRole('alert');
const tapToast = () => user.click(within(alert()).getByRole('button', { name: 'Try again 🔄' }));
const stored = () => localStorage.getItem(STORAGE_KEY);
const frogs = () => within(screen.getByRole('dialog')).getByRole('spinbutton', { name: 'Frog routes' });

/** Leaves the open sheet the only way a route can change under it: the browser's Back. */
async function browserBack() {
  act(() => window.history.back());
  await screen.findByText('Coming soon');
}
const goHome = () => user.click(screen.getByRole('link', { name: /home/i }));

async function fillClimbing() {
  await tap('Add activity');
  await user.click(inSheet('Climbing'));
  await user.click(inSheet('Increase Frog routes'));
}
async function saveClimbing() {
  await fillClimbing();
  await user.click(inSheet('Save'));
}
async function answered() {
  if (screen.queryByRole('img', { name: 'Loading' })) await act(() => vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS));
  await waitFor(() => expect(alert()).toHaveTextContent(/No internet\.|Something went wrong\./));
}
async function expectSavedOnce() {
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Saved! ⭐ +1'));
  await waitFor(() => expect(dialog()).not.toBeInTheDocument());
  expect(server.records.size).toBe(1);
  // Whatever was sent, it was always the identical request.
  expect(new Set(server.bodies.map((b) => JSON.stringify(b))).size).toBe(1);
  expect(stored()).toBeNull();
  expect(alert()).toBeEmptyDOMElement();
}

beforeEach(async () => {
  localStorage.clear();
  Object.assign(server, { records: new Map(), bodies: [], script: [], types: [english, climbing], stateNeedsSignIn: false });
  fetchMock.mockClear();
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  resetSignInRequired();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'], shouldAdvanceTime: true });
  vi.setSystemTime(new Date(2026, 11, 11, 12, 0, 0));
  user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  // A game screen lies before Home in the history, so Back has somewhere to go.
  window.history.pushState({}, '', '/game/nope');
  start();
  await user.click(await screen.findByRole('link', { name: /home/i }));
  await button('Add activity');
});
afterEach(() => {
  app.unmount();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const uncertain: Outcome[] = [
  'lost answer', 'offline', 'timeout', '500, nothing stored', '500 after storing', 'broken body', 'not a record', '4xx without our code',
];

describe.each(uncertain)('no certain answer: %s', (outcome) => {
  beforeEach(async () => {
    server.script = [outcome];
    await saveClimbing();
    await answered();
  });

  it('locks the entry; Try again in the sheet sends the identical request', async () => {
    expect(inSheet('Increase Frog routes')).toBeDisabled();
    expect(within(screen.getByRole('dialog')).getByRole('radio', { name: /Today/ })).toBeDisabled();
    expect(inSheet('Back')).toHaveAttribute('aria-disabled', 'true');
    await user.click(inSheet('Back'));
    expect(frogs()).toHaveAttribute('aria-valuenow', '1');
    expect(within(screen.getByRole('dialog')).queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    await user.click(inSheet('Try again 🔄'));
    await expectSavedOnce();
  });

  it('a double tap on Try again sends one request', async () => {
    server.script = ['hold'];
    await user.dblClick(inSheet('Try again 🔄'));
    expect(server.bodies).toHaveLength(2);
    act(() => server.release());
    await expectSavedOnce();
  });

  it('retry from the toast on a game screen', async () => {
    await browserBack();
    await tapToast();
    await expectSavedOnce();
    expect(screen.getByText('Coming soon')).toBeInTheDocument();
  });

  it('close and reopen: "Not saved yet.", and Add activity shows the locked entry', async () => {
    await user.click(inSheet('Close'));
    expect(alert()).toHaveTextContent('Not saved yet.');
    await tap('Add activity');
    expect(alert()).toBeEmptyDOMElement();
    expect(frogs()).toHaveAttribute('aria-valuenow', '1');
    expect(inSheet('Increase Frog routes')).toBeDisabled();
    await user.click(inSheet('Try again 🔄'));
    await expectSavedOnce();
    await tap('Add activity');
    expect(inSheet('Climbing')).toBeInTheDocument();
  });

  it('close, then retry from the "Not saved yet." toast', async () => {
    await user.click(inSheet('Close'));
    await tapToast();
    await expectSavedOnce();
  });

  it('route change and back home: the locked entry is still the one to finish', async () => {
    await browserBack();
    await goHome();
    await tap('Add activity');
    expect(frogs()).toHaveAttribute('aria-valuenow', '1');
    await user.click(inSheet('Try again 🔄'));
    await expectSavedOnce();
  });

  it('reload: the toast offers it again', async () => {
    reload();
    await waitFor(() => expect(alert()).toHaveTextContent('Not saved yet.'));
    await tapToast();
    await expectSavedOnce();
  });

  it('reload, then Add activity shows the locked entry', async () => {
    reload();
    await tap('Add activity');
    expect(frogs()).toHaveAttribute('aria-valuenow', '1');
    await user.click(inSheet('Try again 🔄'));
    await expectSavedOnce();
  });

  it('fails again and again, through everything, and is still saved once', async () => {
    server.script = ['offline', 'lost answer', '500, nothing stored'];
    await user.click(inSheet('Try again 🔄'));
    await answered();
    await user.click(inSheet('Close'));
    await tapToast();
    await answered();
    reload();
    await tap('Add activity');
    await user.click(inSheet('Try again 🔄'));
    await answered();
    await browserBack();
    await tapToast();
    await expectSavedOnce();
  });
});

describe.each(['sign in', 'login page'] as Outcome[])('sign-in required: %s', (outcome) => {
  it.each(['toast', 'sheet'])('after signing in she finishes the save from the %s', async (from) => {
    server.script = [outcome];
    await saveClimbing();
    expect(await screen.findByText('Ask Dad to sign in')).toBeInTheDocument();
    expect(stored()).not.toBeNull();
    reload();
    await waitFor(() => expect(alert()).toHaveTextContent('Not saved yet.'));
    if (from === 'toast') await tapToast();
    else {
      await tap('Add activity');
      await user.click(inSheet('Try again 🔄'));
    }
    await expectSavedOnce();
  });
});

describe('a definite refusal', () => {
  it('in the sheet: the same content can be edited and saved as a new request', async () => {
    server.script = ['refuse'];
    await saveClimbing();
    await answered();
    expect(alert()).toHaveTextContent('Something went wrong.');
    expect(stored()).toBeNull();
    expect(frogs()).toHaveAttribute('aria-valuenow', '1');
    await user.click(inSheet('Increase Frog routes'));
    await user.click(inSheet('Save'));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Saved! ⭐ +2'));
    expect(server.records.size).toBe(1);
    expect(server.bodies[1].clientId).not.toBe(server.bodies[0].clientId);
  });

  it('refreshes the state, so a route Dad archived disappears from the sheet', async () => {
    server.script = ['refuse'];
    await fillClimbing();
    await user.click(inSheet('Increase 4b routes'));
    server.types = [english, { ...climbing, routes: climbing.routes.map((r) => ({ ...r, archived: r.id === 'rt-frog' })) }];
    await user.click(inSheet('Save'));
    await answered();
    await waitFor(() => expect(screen.queryByText('Frog')).not.toBeInTheDocument());
    await user.click(inSheet('Save'));
    await waitFor(() => expect(server.records.size).toBe(1));
    expect(server.bodies[1].routes).toEqual([{ routeTypeId: 'rt-4b', count: 1 }]);
  });

  it('of the date: goes back to Today', async () => {
    server.script = ['refuse date'];
    await fillClimbing();
    await user.click(screen.getByRole('radio', { name: 'Yesterday' }));
    await user.click(inSheet('Save'));
    await answered();
    expect(screen.getByRole('radio', { name: /Today/ })).toBeChecked();
    expect(frogs()).toHaveAttribute('aria-valuenow', '1');
    await user.click(inSheet('Save'));
    await waitFor(() => expect(server.records.size).toBe(1));
    expect(server.bodies.map((b) => b.date)).toEqual(['2026-12-10', '2026-12-11']);
  });

  it('closing afterwards drops it, as with any unsaved input', async () => {
    server.script = ['refuse'];
    await saveClimbing();
    await answered();
    await user.click(inSheet('Close'));
    expect(alert()).toBeEmptyDOMElement();
    await tap('Add activity');
    expect(inSheet('Climbing')).toBeInTheDocument();
    reload();
    await button('Add activity');
    expect(alert()).toBeEmptyDOMElement();
  });

  it('a double tap on Save after it sends one request', async () => {
    server.script = ['refuse', 'hold'];
    await saveClimbing();
    await answered();
    await user.dblClick(inSheet('Save'));
    expect(server.bodies).toHaveLength(2);
    act(() => server.release());
    await waitFor(() => expect(dialog()).not.toBeInTheDocument());
    expect(server.records.size).toBe(1);
  });

  it.each(['home', 'game'])('with the sheet closed (%s): the toast opens the sheet prefilled', async (where) => {
    server.script = ['offline', 'refuse'];
    await saveClimbing();
    await answered();
    if (where === 'home') await user.click(inSheet('Close'));
    else await browserBack();
    await tapToast();
    await waitFor(() => expect(server.bodies).toHaveLength(2));
    await waitFor(() => expect(alert()).toHaveTextContent('Something went wrong.'));
    expect(dialog()).not.toBeInTheDocument();
    await tapToast();
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(frogs()).toHaveAttribute('aria-valuenow', '1');
    expect(inSheet('Increase Frog routes')).toBeEnabled();
    await user.click(inSheet('Save'));
    await waitFor(() => expect(dialog()).not.toBeInTheDocument());
    expect(server.records.size).toBe(1);
  });

  it('with the sheet closed and the toast dismissed, Add activity still brings the content back', async () => {
    server.script = ['offline', 'refuse'];
    await saveClimbing();
    await answered();
    await user.click(inSheet('Close'));
    await tapToast();
    await waitFor(() => expect(alert()).toHaveTextContent('Something went wrong.'));
    await user.click(within(alert()).getByRole('button', { name: 'Dismiss' }));
    await tap('Add activity');
    expect(frogs()).toHaveAttribute('aria-valuenow', '1');
    expect(inSheet('Save')).toBeInTheDocument();
  });

  it('with the sheet closed survives a reload until she has seen it', async () => {
    server.script = ['offline', 'refuse', 'refuse'];
    await saveClimbing();
    await answered();
    await user.click(inSheet('Close'));
    await tapToast();
    await waitFor(() => expect(alert()).toHaveTextContent('Something went wrong.'));
    reload();
    await waitFor(() => expect(alert()).toHaveTextContent('Not saved yet.'));
    await tapToast();
    await waitFor(() => expect(alert()).toHaveTextContent('Something went wrong.'));
    await tapToast();
    await user.click(await button('Save'));
    await waitFor(() => expect(server.records.size).toBe(1));
    await waitFor(() => expect(stored()).toBeNull());
  });

  it('that arrives behind the sign-in screen is offered again afterwards', async () => {
    server.script = ['hold'];
    vi.spyOn(server, 'store').mockImplementationOnce(() => json(400, { error: 'invalid_route' }));
    await saveClimbing();
    server.stateNeedsSignIn = true;
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    await screen.findByText('Ask Dad to sign in');
    await act(async () => server.release());
    server.stateNeedsSignIn = false;
    reload();
    await waitFor(() => expect(alert()).toHaveTextContent('Not saved yet.'));
  });
});

describe('while a request runs', () => {
  beforeEach(async () => {
    server.script = ['hold'];
    await saveClimbing();
  });

  it('is written down before it is sent: killing the app loses nothing', async () => {
    expect(JSON.parse(stored()!)).toMatchObject(server.bodies[0]);
    reload();
    await waitFor(() => expect(alert()).toHaveTextContent('Not saved yet.'));
    await tapToast();
    await expectSavedOnce();
  });

  it('a route change does not stop it, and the sheet opened meanwhile shows it locked', async () => {
    await browserBack();
    expect(alert()).toBeEmptyDOMElement();
    await goHome();
    await tap('Add activity');
    expect(inSheet('Close')).toHaveAttribute('aria-disabled', 'true');
    await user.click(inSheet(/Try again/));
    expect(server.bodies).toHaveLength(1);
    act(() => server.release());
    await expectSavedOnce();
  });

  it('behind a sign-in screen it still completes and is forgotten', async () => {
    server.stateNeedsSignIn = true;
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    await screen.findByText('Ask Dad to sign in');
    await act(async () => server.release());
    await waitFor(() => expect(stored()).toBeNull());
    expect(server.records.size).toBe(1);
  });
});

it('a double tap on Save sends one request', async () => {
  server.script = ['hold'];
  await fillClimbing();
  await user.dblClick(inSheet('Save'));
  expect(server.bodies).toHaveLength(1);
  act(() => server.release());
  await expectSavedOnce();
});

it('taps that arrive before the screen has reacted send one request', async () => {
  server.script = ['hold'];
  await fillClimbing();
  const save = inSheet('Save');
  await act(async () => {
    save.click();
    save.click();
  });
  expect(server.bodies).toHaveLength(1);
  act(() => server.release());
  await expectSavedOnce();
});

it('the next activity after a finished one is a separate record', async () => {
  server.script = ['lost answer'];
  await saveClimbing();
  await answered();
  await user.click(inSheet('Try again 🔄'));
  await expectSavedOnce();
  await tap('Add activity');
  await user.click(inSheet('English'));
  await user.click(inSheet('Save'));
  await waitFor(() => expect(server.records.size).toBe(2));
});

const entry = {
  clientId: '6f1a5c1e-8f0e-4e0b-9a55-0d5f0c3b7a11', activityTypeId: 'at-gone', date: '2026-12-10',
  routes: [{ routeTypeId: 'rt-gone', count: 3 }], balanceBefore: 5, title: '🏊 Swimming',
};

it('a stored entry of an unknown type is shown by its name and can still be sent', async () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entry));
  reload();
  await tap('Add activity');
  expect(screen.getByRole('dialog', { name: '🏊 Swimming' })).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: /Yesterday/ })).toBeChecked();
  await user.click(inSheet('Try again 🔄'));
  await waitFor(() => expect(server.records.size).toBe(1));
  const { title: _title, balanceBefore: _balance, ...body } = entry;
  expect(server.bodies).toEqual([body]);
});

it('a stored entry of an unknown type that is refused leads back to choosing a type', async () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entry));
  server.script = ['refuse'];
  reload();
  await tap('Add activity');
  await user.click(inSheet('Try again 🔄'));
  await answered();
  expect(inSheet('Climbing')).toBeInTheDocument();
});

it.each([
  ['not JSON', '{"clientId'],
  ['null', 'null'],
  ['no id', JSON.stringify({ ...entry, clientId: undefined })],
  ['no real date', JSON.stringify({ ...entry, date: '2026-13-40' })],
  ['odd routes', JSON.stringify({ ...entry, routes: [{ routeTypeId: 'rt-frog', count: 'x' }] })],
  ['null route', JSON.stringify({ ...entry, routes: [null] })],
])('corrupt storage (%s) is ignored', async (_name, text) => {
  localStorage.setItem(STORAGE_KEY, text);
  reload();
  await button('Add activity');
  expect(alert()).toBeEmptyDOMElement();
  await saveClimbing();
  await expectSavedOnce();
});

it('without storage the pending save still lives in memory', async () => {
  const blocked = () => {
    throw new DOMException('denied', 'SecurityError');
  };
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);
  vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked);
  reload();
  server.script = ['lost answer'];
  await saveClimbing();
  await answered();
  await browserBack();
  await tapToast();
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Saved! ⭐ +1'));
  expect(server.records.size).toBe(1);
});
