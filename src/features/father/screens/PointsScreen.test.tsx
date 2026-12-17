import { screen, waitFor } from '@testing-library/react';
import { afterEach } from 'vitest';
import { makeActivity } from '../../../test-fixtures';
import { setupTestApp, tearDownTestApp } from '../testApp';
import { offline, type TestServer } from '../testServer';

afterEach(tearDownTestApp);

const PUT = 'PUT /api/father/points';
const twelve = (s: TestServer) => void s.activities.push(makeActivity({ points: 12 }));
const field = () => screen.findByRole('textbox', { name: 'New number of points' });

it('Dad types a new number and Kaya has it at once', async () => {
  const app = setupTestApp(twelve);
  await app.openAsFather('/dad');
  await app.follow(/^Points/);
  expect(await screen.findByText('Kaya has 12 ⭐')).toBeInTheDocument();
  await app.user.type(await field(), '20');
  expect(screen.getByText('8 more than now')).toBeInTheDocument();
  await app.tap('Save');
  await app.saved('Saved!');
  expect(app.server.callsTo(PUT).map((c) => c.body)).toEqual([{ from: 12, to: 20 }]);
  expect(await screen.findByText('Kaya has 20 ⭐')).toBeInTheDocument();
  expect(await field()).toHaveValue('');
});

it('only another whole number from 0 to 10000 can be saved', async () => {
  const app = setupTestApp(twelve);
  await app.openAsFather('/dad/points');
  const save = await screen.findByRole('button', { name: 'Save' });
  expect(save).toBeDisabled();
  for (const [text, ok] of [['12', false], ['10001', false], ['10000', true], ['0', true], ['-x5', true]] as const) {
    await app.user.clear(await field());
    await app.user.type(await field(), text);
    if (ok) expect(save).toBeEnabled();
    else expect(save).toBeDisabled();
  }
  expect(await field()).toHaveValue('5');
  expect(screen.getByText('7 fewer than now')).toBeInTheDocument();
});

it('says what Kaya sees when the number is below zero, and can set it to 0', async () => {
  const app = setupTestApp((s) => (s.spent = 6));
  await app.openAsFather('/dad/points');
  expect(await screen.findByText('Kaya has -6 ⭐')).toBeInTheDocument();
  expect(screen.getByText(/Kaya sees 0/)).toBeInTheDocument();
  await app.user.type(await field(), '0');
  await app.tap('Save');
  expect(await screen.findByText('Kaya has 0 ⭐')).toBeInTheDocument();
});

it('points she earned meanwhile are not overwritten: Dad sees the new number first', async () => {
  const app = setupTestApp(twelve);
  await app.openAsFather('/dad/points');
  await app.user.type(await field(), '20');
  app.server.activities.push(makeActivity({ id: 'new', points: 2 }));
  await app.tap('Save');
  await waitFor(() => expect(app.toast()).toHaveTextContent("Kaya's points have just changed."));
  expect(await screen.findByText('Kaya has 14 ⭐')).toBeInTheDocument();
  expect(await field()).toHaveValue('20');
  await app.tap('Save');
  expect(await screen.findByText('Kaya has 20 ⭐')).toBeInTheDocument();
});

it.each([['no internet', offline()], ['a lost answer', 'lost answer' as const]])('"Try again" works after %s', async (_, answer) => {
  const app = setupTestApp(twelve);
  await app.openAsFather('/dad/points');
  await app.user.type(await field(), '20');
  app.server.script[PUT] = [answer];
  await app.tap('Save');
  await waitFor(() => expect(app.toast()).toHaveTextContent('No internet.'));
  await app.tap(/Try again/);
  await app.saved('Saved!');
  expect(app.server.balance()).toBe(20);
});
