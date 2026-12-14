import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import type { ActivityDto, ActivityTypeDto } from '../../../shared/types';
import { ToastProvider } from '../../components/Toast';
import { createQueryClient } from '../../lib/queryClient';
import { HomeScreen } from '../home/HomeScreen';
import { makeState } from '../../test-fixtures';
import { RecordActivitySheet } from './RecordActivitySheet';

const english: ActivityTypeDto = {
  id: 'at-english', key: 'english', name: 'English', emoji: '📚', kind: 'flat', points: 2, routes: [],
};
const route = (id: string, name: string, points: number, perRoutes: number, archived = false) => ({
  id, name, points, perRoutes, archived,
});
const climbing: ActivityTypeDto = {
  id: 'at-climbing', key: 'climbing', name: 'Climbing', emoji: '🧗', kind: 'routes', points: null,
  routes: [route('rt-squirrel', 'Squirrel', 1, 3), route('rt-frog', 'Frog', 1, 1), route('rt-4b', '4b', 2, 1), route('rt-old', 'Old', 1, 1, true)],
};

function activityFor(body: { activityTypeId: string; date: string; routes?: { routeTypeId: string; count: number }[] }): ActivityDto {
  const routes = (body.routes ?? []).filter((r) => r.count > 0);
  const snaps = routes.map((r) => {
    const t = climbing.routes.find((x) => x.id === r.routeTypeId)!;
    return { routeTypeId: t.id, name: t.name, points: t.points, perRoutes: t.perRoutes, count: r.count };
  });
  const points = snaps.reduce((s, r) => s + Math.floor((r.count * r.points) / r.perRoutes), 0);
  return {
    id: 'a-1', activityTypeId: body.activityTypeId, key: 'climbing', name: 'Climbing', emoji: '🧗', date: body.date,
    points, details: { kind: 'routes', routes: snaps }, createdAt: 0,
  };
}

const fetchMock = vi.fn();
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const posts = () =>
  fetchMock.mock.calls.filter((c) => c[0] === '/api/activities').map((c) => JSON.parse(c[1].body as string));
const echo = () => Promise.resolve(json(201, activityFor(JSON.parse(fetchMock.mock.calls.at(-1)![1].body as string))));

function setup(props: { activityTypes?: ActivityTypeDto[]; onSaved?: () => void; onClose?: () => void } = {}) {
  const onSaved = props.onSaved ?? vi.fn();
  const onClose = props.onClose ?? vi.fn();
  const utils = render(
    <QueryClientProvider client={createQueryClient()}>
      <ToastProvider>
        <RecordActivitySheet
          open
          activityTypes={props.activityTypes ?? [english, climbing]}
          balance={5}
          draft={{ current: null }}
          onClose={onClose}
          onSaved={onSaved}
        />
      </ToastProvider>
    </QueryClientProvider>,
  );
  return { ...utils, onSaved, onClose, user: userEvent.setup({ advanceTimers: vi.advanceTimersByTime }) };
}

const save = () => screen.getByRole('button', { name: /save/i });
const plus = (name: string) => screen.getByRole('button', { name: `Increase ${name}` });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'], shouldAdvanceTime: true });
  vi.setSystemTime(new Date(2026, 11, 11, 12, 0, 0));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('step 1 shows one tile per activity type from the data', () => {
  setup({ activityTypes: [{ ...english, name: 'Reading', emoji: '📖' }, climbing] });
  expect(screen.getByRole('button', { name: 'Reading' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Climbing' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /save/i })).not.toBeInTheDocument();
});

it('English: tile, Today preselected, Save posts one request without routes', async () => {
  fetchMock.mockImplementation(echo);
  const { user, onSaved } = setup();
  await user.click(screen.getByRole('button', { name: 'English' }));
  expect(screen.getByRole('radio', { name: /Today/ })).toBeChecked();
  await user.click(save());
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  const [body] = posts();
  expect(body).toMatchObject({ activityTypeId: 'at-english', date: '2026-12-11' });
  expect(body.routes).toBeUndefined();
  expect(body.clientId).toMatch(/^[0-9a-f-]{36}$/);
});

it('date chips: Today, Yesterday and Another day, which opens the rest of the week', async () => {
  const { user } = setup();
  await user.click(screen.getByRole('button', { name: 'English' }));
  const group = screen.getByRole('radiogroup', { name: /day/i });
  expect(within(group).getAllByRole('radio').map((c) => c.textContent)).toEqual(['✓Today', 'Yesterday', '📅 Another day']);
  await user.click(within(group).getByRole('radio', { name: /Another day/ }));
  const chips = within(group).getAllByRole('radio');
  expect(chips).toHaveLength(8);
  expect(chips[7]).toHaveTextContent('Fri 4 Dec');
  await user.click(chips[3]);
  // A chosen older day stays visible as the selected chip.
  expect(within(group).getAllByRole('radio').map((c) => c.textContent)).toEqual(['Today', 'Yesterday', '✓Tue 8 Dec', '📅 Another day']);
});

it('Back returns to step 1', async () => {
  const { user } = setup();
  await user.click(screen.getByRole('button', { name: 'English' }));
  await user.click(screen.getByRole('button', { name: /back/i }));
  expect(screen.getByRole('button', { name: 'Climbing' })).toBeInTheDocument();
});

it('Climbing: names are visible, values derived from the rules, archived types hidden, live total, Save hidden at 0', async () => {
  const { user } = setup();
  await user.click(screen.getByRole('button', { name: 'Climbing' }));
  expect(screen.getByText('Squirrel')).toBeInTheDocument();
  expect(screen.getByText('3 = 1 ⭐')).toBeInTheDocument();
  expect(screen.getByText('1 = 2 ⭐')).toBeInTheDocument();
  expect(screen.queryByText('Old')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /save/i })).not.toBeInTheDocument();
  for (let i = 0; i < 3; i++) await user.click(plus('Squirrel routes'));
  expect(screen.getByTestId('live-total')).toHaveTextContent('= 1 ⭐');
  await user.click(plus('4b routes'));
  expect(screen.getByTestId('live-total')).toHaveTextContent('= 3 ⭐');
  expect(save()).toBeInTheDocument();
});

it('Save posts the counted routes; toast "Saved! ⭐ +1" and onSaved(activity, balanceBefore)', async () => {
  fetchMock.mockImplementation(echo);
  const { user, onSaved } = setup();
  await user.click(screen.getByRole('button', { name: 'Climbing' }));
  for (let i = 0; i < 3; i++) await user.click(plus('Squirrel routes'));
  await user.click(save());
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(posts()[0]).toMatchObject({
    activityTypeId: 'at-climbing', date: '2026-12-11', routes: [{ routeTypeId: 'rt-squirrel', count: 3 }],
  });
  expect(screen.getByRole('status')).toHaveTextContent('Saved! ⭐ +1');
  expect((onSaved as ReturnType<typeof vi.fn>).mock.calls[0][1]).toBe(5);
});

it('a session worth 0 points can be saved: "= 0 ⭐" and the toast has no "+0"', async () => {
  fetchMock.mockImplementation(echo);
  const { user, onSaved } = setup();
  await user.click(screen.getByRole('button', { name: 'Climbing' }));
  await user.click(plus('Squirrel routes'));
  await user.click(plus('Squirrel routes'));
  expect(screen.getByTestId('live-total')).toHaveTextContent('= 0 ⭐');
  await user.click(save());
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(screen.getByRole('status')).toHaveTextContent(/Saved! ⭐$/);
});

it('double taps on Save send one request', async () => {
  let resolve!: (r: Response) => void;
  fetchMock.mockImplementation(() => new Promise<Response>((r) => (resolve = r)));
  const { user, onSaved } = setup();
  await user.click(screen.getByRole('button', { name: 'English' }));
  const button = save();
  await user.click(button);
  await user.click(button);
  await user.dblClick(button);
  expect(posts()).toHaveLength(1);
  resolve(json(201, activityFor({ activityTypeId: 'at-english', date: '2026-12-11' })));
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
});

it('offline: attention toast, sheet and counts stay, Try again re-posts the same clientId', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch')).mockImplementation(echo);
  const { user, onSaved } = setup();
  await user.click(screen.getByRole('button', { name: 'Climbing' }));
  await user.click(plus('Frog routes'));
  await user.click(save());
  await screen.findByText('No internet.');
  expect(screen.getByRole('alert')).toHaveTextContent('No internet.');
  expect(screen.getByRole('button', { name: 'Try again 🔄' })).toBeInTheDocument();
  expect(screen.getByRole('spinbutton', { name: 'Frog routes' })).toHaveAttribute('aria-valuenow', '1');
  await user.click(screen.getByRole('button', { name: /try again/i }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  const sent = posts();
  expect(sent).toHaveLength(2);
  expect(sent[1].clientId).toBe(sent[0].clientId);
});

it('Try again sends what is on screen now, not what was there at the failure', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('x')).mockImplementation(echo);
  const { user, onSaved } = setup();
  await user.click(screen.getByRole('button', { name: 'Climbing' }));
  await user.click(plus('Frog routes'));
  await user.click(save());
  await screen.findByText('No internet.');
  await user.click(plus('Frog routes'));
  await user.click(screen.getByRole('button', { name: /try again/i }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(posts()[1].routes).toEqual([{ routeTypeId: 'rt-frog', count: 2 }]);
});

it('a 400 answer is definite: unchanged content keeps the clientId, changed content gets a new one', async () => {
  fetchMock.mockImplementation(() => Promise.resolve(json(400, { error: 'bad' })));
  const { user } = setup();
  await user.click(screen.getByRole('button', { name: 'Climbing' }));
  await user.click(plus('Frog routes'));
  await user.click(save());
  await screen.findByText('Something went wrong.');
  await user.click(save());
  await waitFor(() => expect(posts()).toHaveLength(2));
  expect(posts()[1].clientId).toBe(posts()[0].clientId);
  await user.click(plus('Frog routes'));
  await user.click(save());
  await waitFor(() => expect(posts()).toHaveLength(3));
  expect(posts()[2].clientId).not.toBe(posts()[0].clientId);
});

it('a 500 proves nothing: changed content keeps the clientId', async () => {
  fetchMock.mockImplementation(() => Promise.resolve(json(500, { error: 'boom' })));
  const { user } = setup();
  await user.click(screen.getByRole('button', { name: 'Climbing' }));
  await user.click(plus('Frog routes'));
  await user.click(save());
  await screen.findByText('Something went wrong.');
  await user.click(plus('Frog routes'));
  await user.click(save());
  await waitFor(() => expect(posts()).toHaveLength(2));
  expect(posts()[1].clientId).toBe(posts()[0].clientId);
});

it('while saving, the sheet cannot be closed or stepped back, and its inputs are off', async () => {
  let resolve!: (r: Response) => void;
  fetchMock.mockImplementation(() => new Promise<Response>((r) => (resolve = r)));
  const { user, onClose } = setup();
  await user.click(screen.getByRole('button', { name: 'Climbing' }));
  await user.click(plus('Frog routes'));
  await user.click(save());
  expect(screen.getByRole('button', { name: 'Close' })).toHaveAttribute('aria-disabled', 'true');
  expect(screen.getByRole('button', { name: 'Back' })).toHaveAttribute('aria-disabled', 'true');
  await user.click(screen.getByRole('button', { name: 'Close' }));
  await user.click(screen.getByRole('button', { name: 'Back' }));
  await user.keyboard('{Escape}');
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Increase Frog routes' })).toBeDisabled();
  expect(screen.getByRole('radio', { name: /Today/ })).toBeDisabled();
  resolve(json(201, activityFor({ activityTypeId: 'at-climbing', date: '2026-12-11', routes: [{ routeTypeId: 'rt-frog', count: 1 }] })));
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Saved!'));
});

it('after a timeout, changed content keeps the clientId (the first request may have succeeded)', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('x')).mockImplementation(echo);
  const { user, onSaved } = setup();
  await user.click(screen.getByRole('button', { name: 'Climbing' }));
  await user.click(plus('Frog routes'));
  await user.click(save());
  await screen.findByText('No internet.');
  await user.click(plus('4b routes'));
  await user.click(save());
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(posts()[1].clientId).toBe(posts()[0].clientId);
});

it('a clientId that met a timeout never rotates, even if a later attempt gets a server answer', async () => {
  fetchMock
    .mockRejectedValueOnce(new TypeError('x'))
    .mockResolvedValueOnce(json(500, { error: 'boom' }))
    .mockImplementation(echo);
  const { user, onSaved } = setup();
  await user.click(screen.getByRole('button', { name: 'Climbing' }));
  await user.click(plus('Frog routes'));
  await user.click(save());
  await screen.findByText('No internet.');
  await user.click(plus('4b routes'));
  await user.click(save());
  await screen.findByText('Something went wrong.');
  await user.click(plus('4b routes'));
  await user.click(save());
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  const ids = posts().map((p) => p.clientId);
  expect(new Set(ids).size).toBe(1);
});

it('if the server returns an older, different record, says so, closes and does not report a normal save', async () => {
  const old = activityFor({ activityTypeId: 'at-climbing', date: '2026-12-11', routes: [{ routeTypeId: 'rt-frog', count: 1 }] });
  fetchMock.mockRejectedValueOnce(new TypeError('x')).mockResolvedValueOnce(json(200, old));
  const { user, onSaved, onClose } = setup();
  await user.click(screen.getByRole('button', { name: 'Climbing' }));
  await user.click(plus('Frog routes'));
  await user.click(save());
  await screen.findByText('No internet.');
  await user.click(plus('4b routes'));
  await user.click(save());
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(screen.getByRole('alert')).toHaveTextContent('It was already saved. Ask Dad to change it.');
  expect(onSaved).not.toHaveBeenCalled();
});

it('midnight with the sheet open keeps the chosen calendar date and relabels the chips', async () => {
  vi.setSystemTime(new Date(2026, 11, 11, 23, 59, 58));
  fetchMock.mockImplementation(echo);
  const { user, onSaved } = setup();
  await user.click(screen.getByRole('button', { name: 'English' }));
  expect(screen.getByRole('radio', { name: /Today/ })).toBeChecked();
  act(() => void vi.advanceTimersByTime(5000));
  await waitFor(() => expect(screen.getByRole('radio', { name: /Yesterday/ })).toBeChecked());
  await user.click(save());
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(posts()[0].date).toBe('2026-12-11');
});

it('Back removes the error toast, whose Try again belongs to the step it left', async () => {
  fetchMock.mockRejectedValue(new TypeError('x'));
  const { user } = setup();
  await user.click(screen.getByRole('button', { name: 'English' }));
  await user.click(save());
  await screen.findByText('No internet.');
  await user.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.queryByText('No internet.')).not.toBeInTheDocument();
});

it('after an uncertain save that had stored a different type, both are recorded, once each', async () => {
  const oldEnglish: ActivityDto = {
    ...activityFor({ activityTypeId: 'at-english', date: '2026-12-11' }),
    activityTypeId: 'at-english', key: 'english', name: 'English', emoji: '📚', points: 2, details: { kind: 'flat', points: 2 },
  };
  fetchMock
    .mockRejectedValueOnce(new TypeError('x')) // English: stored, but the answer never arrived
    .mockResolvedValueOnce(json(200, oldEnglish)) // Climbing under the same id: the server returns English
    .mockImplementation(echo);
  const { user, onSaved } = setup();
  await user.click(screen.getByRole('button', { name: 'English' }));
  await user.click(save());
  await screen.findByText('No internet.');
  await user.click(screen.getByRole('button', { name: 'Back' }));
  await user.click(screen.getByRole('button', { name: 'Climbing' }));
  await user.click(plus('Frog routes'));
  await user.click(save());
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  const sent = posts();
  expect(sent).toHaveLength(3);
  expect(sent[1].clientId).toBe(sent[0].clientId);
  expect(sent[2].clientId).not.toBe(sent[0].clientId);
  expect(sent[2]).toMatchObject({ activityTypeId: 'at-climbing', routes: [{ routeTypeId: 'rt-frog', count: 1 }] });
  expect(screen.getByRole('status')).toHaveTextContent('Saved! ⭐ +1');
  expect((onSaved as ReturnType<typeof vi.fn>).mock.calls[0][1]).toBe(5);
});

function setupHome() {
  const utils = render(
    <QueryClientProvider client={createQueryClient()}>
      <ToastProvider>
        <MemoryRouter>
          <HomeScreen state={makeState({ activityTypes: [english, climbing], balance: 5 })} />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
  return { ...utils, user: userEvent.setup({ advanceTimers: vi.advanceTimersByTime }) };
}

it('closing after an unanswered save keeps the draft: the toast and a reopened sheet bring it back with the same clientId', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('x')).mockImplementation(echo);
  const { user } = setupHome();
  await user.click(screen.getByRole('button', { name: 'Add activity' }));
  await user.click(screen.getByRole('button', { name: 'Climbing' }));
  await user.click(plus('Frog routes'));
  await user.click(save());
  await screen.findByText('No internet.');
  await user.click(plus('Frog routes'));
  await user.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent('Not saved yet.');

  // Via the toast...
  await user.click(screen.getByRole('button', { name: 'Try again 🔄' }));
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(screen.getByRole('spinbutton', { name: 'Frog routes' })).toHaveAttribute('aria-valuenow', '2');
  expect(screen.queryByText('Not saved yet.')).not.toBeInTheDocument();
  // ...and via the big button the content is there as well.
  await user.click(screen.getByRole('button', { name: 'Close' }));
  await user.click(screen.getByRole('button', { name: 'Add activity' }));
  expect(screen.getByRole('spinbutton', { name: 'Frog routes' })).toHaveAttribute('aria-valuenow', '2');
  await user.click(save());
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  const sent = posts();
  expect(sent).toHaveLength(2);
  expect(sent[1].clientId).toBe(sent[0].clientId);
  expect(sent[1].routes).toEqual([{ routeTypeId: 'rt-frog', count: 2 }]);

  // Saved for sure: the next opening starts fresh.
  await user.click(screen.getByRole('button', { name: 'Add activity' }));
  expect(screen.getByRole('button', { name: 'Climbing' })).toBeInTheDocument();
});

it('closing without any unanswered save starts fresh next time and leaves no toast', async () => {
  fetchMock.mockImplementation(() => Promise.resolve(json(400, { error: 'bad' })));
  const { user } = setupHome();
  await user.click(screen.getByRole('button', { name: 'Add activity' }));
  await user.click(screen.getByRole('button', { name: 'Climbing' }));
  await user.click(plus('Frog routes'));
  await user.click(save());
  await screen.findByText('Something went wrong.');
  await user.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('alert')).toBeEmptyDOMElement();
  await user.click(screen.getByRole('button', { name: 'Add activity' }));
  expect(screen.getByRole('button', { name: 'Climbing' })).toBeInTheDocument();
});
