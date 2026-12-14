import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { makeActivity } from '../../../test-fixtures';
import { setupTestApp, tearDownTestApp } from '../testApp';
import { offline, type TestServer } from '../testServer';

afterEach(tearDownTestApp);

/** a-99 is the newest. Points equal the number, so every row can be told apart. */
const many = (n: number) => (s: TestServer) => {
  for (let i = 99; i > 99 - n; i--) s.activities.push(makeActivity({ id: `a-${i}`, points: i, details: { kind: 'flat', points: i } }));
};
const climb = (s: TestServer) =>
  void s.activities.push(
    makeActivity({
      id: 'a-9', key: 'climbing', name: 'Climbing', emoji: '🧗', activityTypeId: 'at-climbing', points: 4, date: '2026-11-02',
      details: {
        kind: 'routes',
        routes: [
          // 2 points each when it was recorded; today's rule says 1. "4a" no longer exists.
          { routeTypeId: 'rt-frog', name: 'Frog', points: 2, perRoutes: 1, count: 1 },
          { routeTypeId: 'rt-4a', name: '4a', points: 2, perRoutes: 1, count: 1 },
        ],
      },
    }),
  );
const rows = () => within(screen.getByRole('list', { name: 'All activities' })).getAllByRole('button');
const shown = () => rows().map((r) => Number(/\+(\d+)/.exec(r.textContent!)![1]));
const LIST = 'GET /api/father/activities';

it('pages with Load more', async () => {
  const app = setupTestApp(many(25));
  await app.openAsFather('/dad/history');
  await waitFor(() => expect(rows()).toHaveLength(20));
  await app.tap('Load more');
  await waitFor(() => expect(rows()).toHaveLength(25));
  expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
});

it('deleting between pages leaves no gaps or duplicates, and refreshes the balance', async () => {
  const app = setupTestApp(many(45));
  await app.openAsFather('/dad/history');
  await waitFor(() => expect(rows()).toHaveLength(20));
  await app.user.click(rows()[0]!);
  await app.tapIn(/English/, /Delete/);
  const states = app.server.callsTo('GET /api/state').length;
  expect(await app.dialog('Delete this activity?')).toHaveTextContent('Kaya will lose 99 ⭐.');
  await app.tapIn('Delete this activity?', 'Cancel');
  expect(app.server.activities).toHaveLength(45);
  await app.tapIn(/English/, /Delete/);
  await app.tapIn('Delete this activity?', 'Delete');
  await waitFor(() => expect(shown()[0]).toBe(98));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(app.server.callsTo('GET /api/state').length).toBeGreaterThan(states);
  for (const size of [40, 44]) {
    await waitFor(() => expect(screen.getByRole('button', { name: 'Load more' })).toBeEnabled());
    await app.tap('Load more');
    await waitFor(() => expect(rows()).toHaveLength(size));
  }
  expect(shown()).toEqual(Array.from({ length: 44 }, (_, i) => 98 - i));
});

it('edits counts with live points from the rates of that day, including a route type that is gone', async () => {
  const app = setupTestApp(climb);
  await app.openAsFather('/dad/history');
  await app.tap(/Climbing/);
  const sheet = within(await app.dialog(/Climbing/));
  expect(sheet.getByText('= 4 ⭐')).toBeInTheDocument();
  await app.user.click(sheet.getByRole('button', { name: 'Increase 4a routes' }));
  expect(sheet.getByText('= 6 ⭐')).toBeInTheDocument();
  // A route she had not climbed counts by today's rule.
  expect(sheet.getByRole('spinbutton', { name: 'Squirrel routes' })).toHaveAttribute('aria-valuenow', '0');
  await app.user.click(sheet.getByRole('button', { name: 'Save' }));
  await app.saved('Saved!');
  expect(app.server.callsTo('PUT /api/father/activities/a-9')[0]!.body).toEqual({
    date: '2026-11-02',
    routes: [
      { routeTypeId: 'rt-frog', count: 1 },
      { routeTypeId: 'rt-4a', count: 2 },
    ],
  });
  await waitFor(() => expect(shown()).toEqual([6]));
});

it('a date-only edit sends no routes; the future and an empty date are refused', async () => {
  const app = setupTestApp(climb);
  await app.openAsFather('/dad/history');
  await app.tap(/Climbing/);
  const date = await screen.findByLabelText('Day');
  expect(date).toHaveAttribute('max', '2026-12-11');
  const save = screen.getByRole('button', { name: 'Save' });
  for (const bad of ['2026-12-12', '']) {
    fireEvent.change(date, { target: { value: bad } });
    expect(save).toBeDisabled();
  }
  fireEvent.change(date, { target: { value: '2025-01-31' } });
  await app.user.click(save);
  await app.saved('Saved!');
  expect(app.server.callsTo('PUT /api/father/activities/a-9')[0]!.body).toEqual({ date: '2025-01-31' });
});

it('an activity without any route cannot be saved', async () => {
  const app = setupTestApp(climb);
  await app.openAsFather('/dad/history');
  await app.tap(/Climbing/);
  await app.tap('Decrease Frog routes');
  await app.tap('Decrease 4a routes');
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
});

it('says when nothing is recorded, and offers Try again when it cannot load', async () => {
  // StrictMode starts the first request twice (it cancels the first); then the try and its two quiet retries.
  const app = setupTestApp((s) => (s.script[LIST] = [offline(), offline(), offline(), offline()]));
  await app.openAsFather('/dad/history');
  // Two quiet retries come first.
  await act(() => vi.advanceTimersByTimeAsync(2000));
  await app.tap(/Try again/);
  expect(await screen.findByText('No activities yet.')).toBeInTheDocument();
});

it('a cancelled PIN while loading leaves a way to try again', async () => {
  const app = setupTestApp(many(2));
  await app.openAsFather();
  app.server.expireSessions();
  await app.follow(/Full history/);
  await app.tapIn('Dad mode', 'Close');
  await app.tap(/Try again/);
  await app.typePin('1234');
  await waitFor(() => expect(rows()).toHaveLength(2));
});

describe.each([
  ['Done', (app: ReturnType<typeof setupTestApp>) => app.tap('Done')],
  ['hiding the app', async (app: ReturnType<typeof setupTestApp>) => app.hide()],
])('%s while the pages load again after an edit', (_name, leave) => {
  it('asks for no PIN and loads no further page', async () => {
    const app = setupTestApp(many(25));
    await app.openAsFather('/dad/history');
    await waitFor(() => expect(rows()).toHaveLength(20));
    await app.tap('Load more');
    await waitFor(() => expect(rows()).toHaveLength(25));
    await app.user.click(rows()[0]!);
    fireEvent.change(await screen.findByLabelText('Day'), { target: { value: '2025-01-31' } });
    app.server.script[LIST] = ['slow'];
    const before = app.server.callsTo(LIST).length;
    await app.tap('Save');
    await waitFor(() => expect(app.server.callsTo(LIST).length).toBe(before + 1));
    await leave(app);
    await waitFor(() => expect(window.location.pathname).toBe('/'));
    app.server.release();
    await act(() => vi.advanceTimersByTimeAsync(500));
    expect(app.server.callsTo(LIST).length).toBe(before + 1);
    expect(screen.queryByRole('dialog', { name: 'Dad mode' })).not.toBeInTheDocument();
  });
});

it('after a lost answer, Save sends the counts again even when they are back at the opening values', async () => {
  const app = setupTestApp(climb);
  await app.openAsFather('/dad/history');
  await app.tap(/Climbing/);
  const sheet = within(await app.dialog(/Climbing/));
  const PUT = 'PUT /api/father/activities/a-9';
  await app.user.click(sheet.getByRole('button', { name: 'Increase Frog routes' }));
  app.server.script[PUT] = ['lost answer'];
  await app.user.click(sheet.getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(app.toast()).toHaveTextContent('No internet.'));
  await app.user.click(sheet.getByRole('button', { name: 'Decrease Frog routes' }));
  await app.user.click(sheet.getByRole('button', { name: 'Save' }));
  await app.saved('Saved!');
  expect(app.server.callsTo(PUT)[1]!.body).toEqual({
    date: '2026-11-02',
    routes: [
      { routeTypeId: 'rt-frog', count: 1 },
      { routeTypeId: 'rt-4a', count: 1 },
    ],
  });
  const frog = (app.server.activities[0]!.details as { routes: { routeTypeId: string; count: number }[] }).routes[0]!;
  expect(frog.count).toBe(1);
});
