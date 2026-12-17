import { screen, waitFor } from '@testing-library/react';
import { afterEach } from 'vitest';
import { STORAGE_KEY } from '../record/pendingSave';
import { setupTestApp, tearDownTestApp } from './testApp';
import { errorAnswer } from './testServer';

afterEach(tearDownTestApp);

const pending = { clientId: 'c-1', activityTypeId: 'at-english', date: '2026-12-10', balanceBefore: 0, title: '📚 English' };
const POST = 'POST /api/activities';

async function openWithPending() {
  const app = setupTestApp();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(pending));
  await app.openAsFather();
  expect(await screen.findByText('Not saved yet: 📚 English, Yesterday')).toBeInTheDocument();
  return app;
}
const menuTryAgain = () => screen.getAllByRole('button', { name: 'Try again 🔄' })[0]!;
const gone = () => waitFor(() => expect(screen.queryByText(/Not saved yet: /)).not.toBeInTheDocument());

it('lists the father screens and the words mastered', async () => {
  const app = setupTestApp((s) => {
    s.wordsMastered = 7;
    s.goal = { name: 'Lego', cost: 30 };
  });
  await app.openAsFather();
  expect(await screen.findByText('Words mastered: 7')).toBeInTheDocument();
  expect(screen.getAllByRole('link').map((l) => l.getAttribute('href'))).toEqual(['/dad/goal', '/dad/points', '/dad/rules', '/dad/history', '/dad/pin']);
  expect(screen.queryByText(/Not saved yet/)).not.toBeInTheDocument();
});

it('a pending activity can be sent from the menu', async () => {
  const app = await openWithPending();
  await app.user.click(menuTryAgain());
  await gone();
  expect(app.server.callsTo(POST)).toHaveLength(1);
  expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
});

it('a pending activity can be thrown away after a confirm', async () => {
  const app = await openWithPending();
  await app.tap('Throw away');
  await app.tapIn('Throw away this activity?', 'Cancel');
  expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull();
  await app.tap('Throw away');
  expect(await app.dialog('Throw away this activity?')).toHaveTextContent(
    'It may already be saved. Check the history after throwing it away.',
  );
  const states = app.server.callsTo('GET /api/state').length;
  await app.tapIn('Throw away this activity?', 'Throw away');
  await gone();
  expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  await waitFor(() => expect(app.server.callsTo('GET /api/state').length).toBeGreaterThan(states));
  expect(app.server.callsTo(POST)).toHaveLength(0);
  expect(app.toast()).toBeEmptyDOMElement();
});

it('an activity the server refuses stays in the menu until it is thrown away', async () => {
  const app = await openWithPending();
  app.server.script[POST] = [errorAnswer(400, 'invalid_activity_type')];
  await app.user.click(menuTryAgain());
  await waitFor(() => expect(app.toast()).toHaveTextContent('Something went wrong.'));
  expect(screen.getByText(/Not saved yet: /)).toBeInTheDocument();
  await app.tap('Throw away');
  await app.tapIn('Throw away this activity?', 'Throw away');
  await gone();
  expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  expect(app.toast()).toBeEmptyDOMElement();
});
