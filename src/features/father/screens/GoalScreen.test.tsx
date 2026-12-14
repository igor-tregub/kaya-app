import { act, screen, waitFor } from '@testing-library/react';
import { afterEach } from 'vitest';
import { makeActivity } from '../../../test-fixtures';
import { setupTestApp, tearDownTestApp } from '../testApp';
import { offline, type TestServer } from '../testServer';

afterEach(tearDownTestApp);

const REDEEM = 'POST /api/father/goal/redeem';
const points = (n: number) => (s: TestServer) => {
  s.activities.push(makeActivity({ points: n }));
  s.goal = { name: 'Lego', cost: 30 };
};
const name = () => screen.findByRole('textbox', { name: 'What is the present?' });
const cost = () => screen.findByRole('textbox', { name: 'How many points?' });

it('creates the first goal; only whole numbers from 1 to 10000 and a name are accepted', async () => {
  const app = setupTestApp();
  await app.openAsFather('/dad/goal');
  const save = await screen.findByRole('button', { name: 'Save goal' });
  expect(save).toBeDisabled();
  await app.user.type(await name(), '  Lego ');
  for (const bad of ['0', '10001', '12345']) {
    await app.user.clear(await cost());
    await app.user.type(await cost(), bad);
    expect(save).toBeDisabled();
  }
  await app.user.clear(await cost());
  await app.user.type(await cost(), '3a0');
  expect(await cost()).toHaveAttribute('inputmode', 'numeric');
  await app.user.click(save);
  await app.saved('Saved!');
  expect(app.server.goal).toEqual({ name: 'Lego', cost: 30 });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('asks before replacing a goal', async () => {
  const app = setupTestApp(points(5));
  await app.openAsFather('/dad/goal');
  expect(await name()).toHaveValue('Lego');
  expect(screen.getByRole('button', { name: 'Save goal' })).toBeDisabled();
  await app.user.clear(await name());
  await app.user.type(await name(), 'Bike');
  await app.tap('Save goal');
  await app.tapIn('Replace "Lego"?', 'Cancel');
  expect(app.server.goal!.name).toBe('Lego');
  expect(await name()).toHaveValue('Bike');
  await app.tap('Save goal');
  await app.tapIn('Replace "Lego"?', 'Replace');
  await app.saved('Saved!');
  expect(app.server.goal).toEqual({ name: 'Bike', cost: 30 });
});

it('"Present given" is off until the goal is ready', async () => {
  const app = setupTestApp(points(29));
  await app.openAsFather('/dad/goal');
  expect(await screen.findByRole('button', { name: /Present given/ })).toBeDisabled();
  expect(screen.getByText('1 more ⭐ to go')).toBeInTheDocument();
});

it('Present given: confirm with cost and rest, one request, fresh state, then a new goal', async () => {
  const app = setupTestApp(points(35));
  await app.openAsFather('/dad/goal');
  await app.tap(/Present given/);
  const dialog = await app.dialog('Give "Lego" now?');
  expect(dialog).toHaveTextContent('It costs 30 ⭐. Kaya will have 5 ⭐ left.');
  expect(app.server.callsTo(REDEEM)).toHaveLength(0);
  const states = app.server.callsTo('GET /api/state').length;
  app.server.script[REDEEM] = ['hold'];
  const confirm = screen.getAllByRole('button', { name: /Present given/ }).at(-1)!;
  await app.user.dblClick(confirm);
  await act(async () => app.server.release());
  expect(await screen.findByText(/Kaya has 5 ⭐ left/)).toBeInTheDocument();
  expect(app.server.callsTo(REDEEM)).toHaveLength(1);
  await waitFor(() => expect(app.server.callsTo('GET /api/state').length).toBeGreaterThan(states));
  expect(app.server.spent).toBe(30);
  await app.tap(/Set a new goal/);
  expect(await name()).toHaveValue('');
  expect(screen.queryByRole('button', { name: /Present given/ })).not.toBeInTheDocument();
});

it('Present given with a lost answer is recognised as done and spends only once', async () => {
  const app = setupTestApp(points(35));
  await app.openAsFather('/dad/goal');
  await app.tap(/Present given/);
  app.server.script[REDEEM] = ['lost answer'];
  await app.tapIn('Give "Lego" now?', /Present given/);
  expect(await screen.findByText(/Kaya has 5 ⭐ left/)).toBeInTheDocument();
  expect(app.server.spent).toBe(30);
  expect(app.server.callsTo(REDEEM)).toHaveLength(1);
});

it('Present given sends the goal shown in the dialog', async () => {
  const app = setupTestApp(points(35));
  await app.openAsFather('/dad/goal');
  await app.tap(/Present given/);
  await app.dialog('Give "Lego" now?');
  await app.tapIn('Give "Lego" now?', /Present given/);
  expect(await screen.findByText(/Kaya has 5 ⭐ left/)).toBeInTheDocument();
  expect(app.server.callsTo(REDEEM)[0]!.body).toEqual({ name: 'Lego', cost: 30 });
});

it('when the goal was changed meanwhile, the dialog closes, nothing is spent and Dad is told', async () => {
  const app = setupTestApp(points(100));
  await app.openAsFather('/dad/goal');
  await app.tap(/Present given/);
  await app.dialog('Give "Lego" now?');
  app.server.goal = { name: 'Bike', cost: 50 };
  await app.tapIn('Give "Lego" now?', /Present given/);
  await waitFor(() => expect(app.toast()).toHaveTextContent('The goal has changed.'));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(app.server.spent).toBe(0);
  expect(app.server.callsTo(REDEEM)).toHaveLength(1);
  expect(await screen.findByRole('heading', { name: 'Bike' })).toBeInTheDocument();
});

it('shows the real number to go, and the debt, when the balance is below zero', async () => {
  const app = setupTestApp(points(0));
  app.server.spent = 6;
  await app.openAsFather('/dad/goal');
  expect(await screen.findByText('36 more ⭐ to go')).toBeInTheDocument();
  expect(screen.getByText(/Balance: -6 ⭐/)).toBeInTheDocument();
});

it('"Kaya will have N left" does not change when the balance is refetched behind the dialog', async () => {
  const app = setupTestApp(points(35));
  await app.openAsFather('/dad/goal');
  await app.tap('Present given');
  const dialog = await app.dialog('Give "Lego" now?');
  expect(dialog).toHaveTextContent('Kaya will have 5 ⭐ left.');
  app.server.script[REDEEM] = [offline()];
  app.server.spent = -10;
  await app.tapIn('Give "Lego" now?', 'Present given');
  await waitFor(() => expect(app.toast()).toHaveTextContent('No internet.'));
  await waitFor(() => expect(app.server.callsTo('GET /api/state').length).toBeGreaterThan(1));
  expect(await app.dialog('Give "Lego" now?')).toHaveTextContent('Kaya will have 5 ⭐ left.');
});

it('the goal form cannot be typed into while it is saved', async () => {
  const app = setupTestApp();
  await app.openAsFather('/dad/goal');
  await app.user.type(await name(), 'Lego');
  await app.user.type(await cost(), '30');
  app.server.script['PUT /api/father/goal'] = ['hold'];
  await app.tap('Save goal');
  await waitFor(() => expect(app.server.callsTo('PUT /api/father/goal')).toHaveLength(1));
  expect(await name()).toHaveAttribute('readonly');
  expect(await cost()).toHaveAttribute('readonly');
  app.server.release();
  await app.saved('Saved!');
  expect(await name()).not.toHaveAttribute('readonly');
});
