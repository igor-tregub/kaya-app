import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import type { ActivityDto } from '../../../shared/types';
import { makeActivity } from '../../test-fixtures';
import { bar, path, queryBar, setupTestApp, tearDownTestApp } from './testApp';
import { errorAnswer, offline } from './testServer';

afterEach(tearDownTestApp);

const MINUTE = 60_000;
const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const climb = (over: Partial<ActivityDto> = {}) =>
  makeActivity({
    id: 'a-9', key: 'climbing', name: 'Climbing', emoji: '🧗', activityTypeId: 'at-climbing', points: 2, date: '2026-12-10',
    details: { kind: 'routes', routes: [{ routeTypeId: 'rt-frog', name: 'Frog', points: 1, perRoutes: 1, count: 2 }] },
    ...over,
  });
const PUT = 'PUT /api/father/activities/a-9';

async function editClimb(app: ReturnType<typeof setupTestApp>) {
  await app.openAsFather('/dad/history');
  await app.tap(/Climbing: 2× Frog/);
  await app.tap('Increase Frog routes');
}

describe('coming and going', () => {
  it('Dad on Home opens the PinPad over Home, then the menu; Done goes Home and ends the session', async () => {
    const app = setupTestApp();
    app.open('/');
    await app.tap('Dad');
    expect(path()).toBe('/');
    await app.typePin('1234');
    await bar();
    expect(path()).toBe('/dad');
    await app.tap('Done');
    await waitFor(() => expect(path()).toBe('/'));
    expect(queryBar()).not.toBeInTheDocument();
    expect(app.server.callsTo('DELETE /api/father/session')).toEqual([expect.objectContaining({ token: 'token-1' })]);
    expect(app.server.tokens.size).toBe(0);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opened directly, /dad asks for the PIN there; cancelling goes Home', async () => {
    const app = setupTestApp();
    app.open('/dad/rules');
    await app.dialog('Dad mode');
    expect(path()).toBe('/dad/rules');
    await app.tap('Close');
    await waitFor(() => expect(path()).toBe('/'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows the bar on Home too, and Dad then needs no PIN', async () => {
    const app = setupTestApp();
    await app.openAsFather();
    act(() => window.history.pushState({}, '', '/'));
    act(() => void window.dispatchEvent(new PopStateEvent('popstate')));
    await app.tap('Dad');
    await waitFor(() => expect(path()).toBe('/dad'));
    expect(queryBar()).toBeInTheDocument();
    expect(app.server.logins).toBe(1);
  });

  it('keeps the token out of storage', async () => {
    const app = setupTestApp();
    await app.openAsFather();
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain('token-1');
  });
});

describe('automatic exit', () => {
  it('after 5 minutes without a touch or key: bar gone, session deleted, Home', async () => {
    const app = setupTestApp();
    await app.openAsFather();
    await advance(5 * MINUTE - 5000);
    expect(queryBar()).toBeInTheDocument();
    await advance(6000);
    expect(queryBar()).not.toBeInTheDocument();
    expect(path()).toBe('/');
    expect(app.server.callsTo('DELETE /api/father/session')).toHaveLength(1);
  });

  it('every touch starts the 5 minutes again', async () => {
    const app = setupTestApp();
    await app.openAsFather();
    await advance(4 * MINUTE);
    fireEvent.pointerDown(document.body);
    await advance(4 * MINUTE);
    expect(queryBar()).toBeInTheDocument();
    await advance(MINUTE + 1000);
    expect(queryBar()).not.toBeInTheDocument();
  });

  it('a touch after a sleep that froze the timer ends father mode instead of extending it', async () => {
    const app = setupTestApp();
    await app.openAsFather();
    vi.setSystemTime(Date.now() + 10 * MINUTE);
    fireEvent.pointerDown(document.body);
    await waitFor(() => expect(queryBar()).not.toBeInTheDocument());
  });

  it('when the app goes to the background: closes open sheets and goes Home', async () => {
    const app = setupTestApp((s) => s.activities.push(climb()));
    await editClimb(app);
    app.hide();
    await waitFor(() => expect(path()).toBe('/'));
    expect(queryBar()).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(app.server.callsTo('DELETE /api/father/session')).toHaveLength(1);
    expect(app.server.callsTo(PUT)).toHaveLength(0);
  });

  it('a login answered after the app was hidden does not open father mode', async () => {
    const app = setupTestApp((s) => (s.script['POST /api/father/session'] = ['hold']));
    app.open('/');
    await app.tap('Dad');
    await app.typePin('1234');
    app.hide();
    act(() => app.server.release());
    await waitFor(() => expect(app.server.callsTo('DELETE /api/father/session')).toHaveLength(1));
    expect(app.server.tokens.size).toBe(0);
    expect(queryBar()).not.toBeInTheDocument();
    expect(path()).toBe('/');
  });

  it('a 401 that arrives after the exit does not ask for the PIN', async () => {
    const app = setupTestApp((s) => s.activities.push(climb()));
    await editClimb(app);
    app.server.script[PUT] = ['hold'];
    await app.tap('Save');
    app.server.expireSessions();
    app.hide();
    await act(async () => app.server.release());
    await advance(100);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(app.toast()).toBeEmptyDOMElement();
  });
});

describe('a session that expired on the server', () => {
  it('asks for the PIN over the form and sends the same request again', async () => {
    const app = setupTestApp((s) => s.activities.push(climb()));
    await editClimb(app);
    // Busy on the screen without any request: the client stays active, the server session runs out.
    for (let i = 0; i < 3; i++) {
      await advance(2 * MINUTE);
      fireEvent.pointerDown(document.body);
    }
    app.server.expireSessions();
    await app.tap('Save');
    await app.typePin('1234');
    await app.saved('Saved!');
    const puts = app.server.callsTo(PUT);
    expect(puts).toHaveLength(2);
    expect(puts[1]!.body).toEqual(puts[0]!.body);
    expect(puts.map((c) => c.token)).toEqual(['token-1', 'token-2']);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('cancelling the PIN fails quietly and keeps the form', async () => {
    const app = setupTestApp((s) => s.activities.push(climb()));
    await editClimb(app);
    app.server.expireSessions();
    await app.tap('Save');
    await app.tapIn('Dad mode', 'Close');
    const sheet = await app.dialog(/Climbing/);
    expect(within(sheet).getByRole('spinbutton', { name: 'Frog routes' })).toHaveAttribute('aria-valuenow', '3');
    expect(app.toast()).toBeEmptyDOMElement();
    expect(app.server.callsTo(PUT)).toHaveLength(1);
    expect(queryBar()).toBeInTheDocument();
    // The next try asks again and then works.
    await app.tapIn(/Climbing/, 'Save');
    await app.typePin('1234');
    await app.saved('Saved!');
  });

  it('a second 401 after a fresh PIN does not loop', async () => {
    const app = setupTestApp((s) => s.activities.push(climb()));
    await editClimb(app);
    app.server.script[PUT] = [errorAnswer(401, 'father_required'), errorAnswer(401, 'father_required')];
    await app.tap('Save');
    await app.typePin('1234');
    await waitFor(() => expect(app.toast()).toHaveTextContent('Something went wrong.'));
    expect(app.server.callsTo(PUT)).toHaveLength(2);
    expect(screen.queryByRole('dialog', { name: 'Dad mode' })).not.toBeInTheDocument();
  });
});

describe('errors while saving', () => {
  it('offline: says so, keeps the form, sends again only on a tap', async () => {
    const app = setupTestApp((s) => s.activities.push(climb()));
    await editClimb(app);
    app.server.script[PUT] = [offline()];
    await app.tap('Save');
    await waitFor(() => expect(app.toast()).toHaveTextContent('No internet.'));
    await advance(30_000);
    expect(app.server.callsTo(PUT)).toHaveLength(1);
    await app.tap('Try again 🔄');
    await app.saved('Saved!');
    expect(app.server.callsTo(PUT)).toHaveLength(2);
  });

  it('the message goes away with the sheet it belongs to', async () => {
    const app = setupTestApp((s) => s.activities.push(climb()));
    await editClimb(app);
    app.server.script[PUT] = [offline()];
    await app.tap('Save');
    await waitFor(() => expect(app.toast()).toHaveTextContent('No internet.'));
    await app.tapIn(/Climbing/, 'Close');
    expect(app.toast()).toBeEmptyDOMElement();
  });
});
