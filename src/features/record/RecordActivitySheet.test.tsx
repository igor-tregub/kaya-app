import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, vi } from 'vitest';
import type { ActivityDto, ActivityTypeDto } from '../../../shared/types';
import { ToastProvider } from '../../components/Toast';
import { createQueryClient } from '../../lib/queryClient';
import { PendingSaveProvider } from './PendingSaveProvider';
import { RecordActivitySheet } from './RecordActivitySheet';
import { speak } from '../../lib/speech';

vi.mock('../../lib/speech', () => ({ speak: vi.fn(), stopSpeaking: vi.fn(), prepareToSpeak: vi.fn() }));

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

/** What a route is worth, as drawn under its name. */
function worth(name: string) {
  const box = within(screen.getByRole('button', { name: `Say ${name}` })).getByTestId('route-worth');
  return { routes: box.querySelectorAll('[data-testid="route-mini"]').length, text: box.textContent };
}

function setup(props: { activityTypes?: ActivityTypeDto[]; onSaved?: () => void; onClose?: () => void } = {}) {
  const onSaved = props.onSaved ?? vi.fn();
  const onClose = props.onClose ?? vi.fn();
  const utils = render(
    <QueryClientProvider client={createQueryClient()}>
      <ToastProvider>
        <PendingSaveProvider>
          <RecordActivitySheet
            open
            activityTypes={props.activityTypes ?? [english, climbing]}
            balance={5}
            onClose={onClose}
            onSaved={onSaved}
          />
        </PendingSaveProvider>
      </ToastProvider>
    </QueryClientProvider>,
  );
  return { ...utils, onSaved, onClose, user: userEvent.setup({ advanceTimers: vi.advanceTimersByTime }) };
}

const save = () => screen.getByRole('button', { name: /save/i });
const plus = (name: string) => screen.getByRole('button', { name: `Increase ${name}` });

beforeEach(() => {
  localStorage.clear();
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

it('Climbing: names are visible, values derived from the rules, archived types hidden, live total, Save off at 0', async () => {
  const { user } = setup();
  await user.click(screen.getByRole('button', { name: 'Climbing' }));
  expect(screen.getByText('Squirrel')).toBeInTheDocument();
  // Counted in pictures: three squirrels = one star, one 4b = two stars.
  expect(worth('Squirrel')).toEqual({ routes: 3, text: '=⭐' });
  expect(worth('4b')).toEqual({ routes: 1, text: '=⭐⭐' });
  expect(screen.queryByText('Old')).not.toBeInTheDocument();
  // There from the start: if the row came with the first tap, the sheet would grow and the next tap hit another route.
  expect(save()).toBeDisabled();
  expect(save()).toHaveTextContent('✔');
  expect(screen.getByTestId('live-total')).toHaveTextContent('= 0 ⭐');
  for (let i = 0; i < 3; i++) await user.click(plus('Squirrel routes'));
  expect(screen.getByTestId('live-total')).toHaveTextContent('= 1 ⭐');
  await user.click(plus('4b routes'));
  expect(screen.getByTestId('live-total')).toHaveTextContent('= 3 ⭐');
  expect(save()).toBeEnabled();
});

it('every route has a picture: the animal of its name, or else a climbing hold', async () => {
  const { user } = setup();
  await user.click(screen.getByRole('button', { name: 'Climbing' }));
  const picture = (name: string) => within(screen.getByRole('button', { name: `Say ${name}` })).getByTestId('route-picture');
  expect(picture('Squirrel')).toHaveAttribute('src', '/art/routes/squirrel.svg');
  expect(picture('Frog')).toHaveAttribute('src', '/quiz/frog.svg');
  expect(picture('4b').tagName.toLowerCase()).toBe('svg');
});

it('says the name of a route when its picture is tapped, and with the first one counted', async () => {
  const { user } = setup();
  await user.click(screen.getByRole('button', { name: 'Climbing' }));
  vi.mocked(speak).mockClear();
  await user.click(screen.getByRole('button', { name: 'Say 4b' }));
  expect(speak).toHaveBeenLastCalledWith('4 B');
  await user.click(plus('Frog routes'));
  expect(speak).toHaveBeenLastCalledWith('Frog');
  await user.click(plus('Frog routes'));
  expect(speak).toHaveBeenCalledTimes(2);
});

it('writes the number where there are too many to count', async () => {
  const many = { ...climbing, routes: [route('rt-long', 'Long', 6, 10)] };
  const { user } = setup({ activityTypes: [english, many] });
  await user.click(screen.getByRole('button', { name: /Climbing/ }));
  expect(worth('Long')).toEqual({ routes: 1, text: '10 ×=6 ×⭐' });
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
  expect(screen.getByRole('status')).toHaveAttribute('data-place', 'low');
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
  expect(screen.getByRole('spinbutton', { name: 'Frog routes' })).toHaveAttribute('aria-valuenow', '1');
  await user.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Try again 🔄' }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  const sent = posts();
  expect(sent).toHaveLength(2);
  expect(sent[1].clientId).toBe(sent[0].clientId);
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

it('a refused save can be edited: no locked entry, and Back removes the error toast', async () => {
  fetchMock.mockImplementation(() => Promise.resolve(json(400, { error: 'invalid_route' })));
  const { user } = setup();
  await user.click(screen.getByRole('button', { name: 'English' }));
  await user.click(save());
  await screen.findByText('Something went wrong.');
  await user.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.queryByText('Something went wrong.')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Climbing' })).toBeInTheDocument();
});

it('taps that land after the save finished send nothing, even if the parent keeps the sheet open', async () => {
  fetchMock.mockImplementation(echo);
  const { user, onSaved } = setup();
  await user.click(screen.getByRole('button', { name: 'English' }));
  await user.click(save());
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  await user.click(save());
  expect(posts()).toHaveLength(1);
});

describe('keyboard in the date chips', () => {
  const day = (name: RegExp) => screen.getByRole('radio', { name });
  async function openDays() {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'English' }));
    day(/Another day/).focus();
    await user.keyboard('{Enter}');
    return user;
  }

  it('opening the rest of the week keeps focus on the chosen day', async () => {
    await openDays();
    expect(screen.getAllByRole('radio')).toHaveLength(8);
    expect(day(/Today/)).toHaveFocus();
  });

  it('arrows move through the open list without collapsing it; Enter chooses, collapses and keeps focus', async () => {
    const user = await openDays();
    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');
    expect(screen.getAllByRole('radio')).toHaveLength(8);
    expect(day(/Tue 8 Dec/)).toBeChecked();
    expect(day(/Tue 8 Dec/)).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(screen.getAllByRole('radio')).toHaveLength(4);
    expect(day(/Tue 8 Dec/)).toBeChecked();
    expect(day(/Tue 8 Dec/)).toHaveFocus();
  });

  it('arrowing onto "Another day" opens the list and stays inside it', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'English' }));
    day(/Today/).focus();
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(screen.getAllByRole('radio')).toHaveLength(8);
    expect(day(/Yesterday/)).toHaveFocus();
  });
});
