import { screen, waitFor, within } from '@testing-library/react';
import { afterEach } from 'vitest';
import { setupTestApp, tearDownTestApp } from '../testApp';

afterEach(tearDownTestApp);

const open = async () => {
  const app = setupTestApp();
  await app.openAsFather('/dad/rules');
  await screen.findByText('Changes count only for new activities.');
  return app;
};
const POST = 'POST /api/father/route-types';

it('changes the English points', async () => {
  const app = await open();
  const save = screen.getByRole('button', { name: 'Save English points' });
  expect(save).toBeDisabled();
  await app.tap('Increase English points');
  await app.user.click(save);
  await app.saved('Saved!');
  expect(app.server.types[0]!.points).toBe(3);
  expect(screen.getByRole('spinbutton', { name: 'English points' })).toHaveAttribute('aria-valuenow', '3');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Save English points' })).toBeDisabled());
});

it('adds a route type', async () => {
  const app = await open();
  await app.tap(/Add route type/);
  const sheet = within(await app.dialog('New route type'));
  expect(sheet.getByRole('button', { name: 'Save' })).toBeDisabled();
  await app.user.type(sheet.getByRole('textbox', { name: 'Name' }), '4c');
  await app.user.click(sheet.getByRole('button', { name: 'Increase Points' }));
  await app.user.click(sheet.getByRole('button', { name: 'Increase Routes' }));
  expect(sheet.getByText('2 routes = 2 ⭐')).toBeInTheDocument();
  await app.user.click(sheet.getByRole('button', { name: 'Save' }));
  expect(await screen.findByText('4c')).toBeInTheDocument();
  expect(app.server.callsTo(POST)[0]!.body).toEqual({ activityTypeId: 'at-climbing', name: '4c', points: 2, perRoutes: 2 });
});

it('a lost answer followed by Try again does not add the route twice', async () => {
  const app = await open();
  await app.tap(/Add route type/);
  await app.user.type(await screen.findByRole('textbox', { name: 'Name' }), '4c');
  app.server.script[POST] = ['lost answer'];
  await app.tap('Save');
  await app.tap('Try again 🔄');
  await app.saved('Saved!');
  expect(app.server.types[1]!.routes.filter((r) => r.name === '4c')).toHaveLength(1);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('edits a route type', async () => {
  const app = await open();
  await app.tap('Edit Squirrel');
  const input = await screen.findByRole('textbox', { name: 'Name' });
  expect(input).toHaveValue('Squirrel');
  await app.user.clear(input);
  await app.user.type(input, 'Beaver');
  await app.tap('Save');
  expect(await screen.findByText('Beaver')).toBeInTheDocument();
  expect(app.server.callsTo('PUT /api/father/route-types/rt-squirrel')[0]!.body).toEqual({
    activityTypeId: 'at-climbing', name: 'Beaver', points: 1, perRoutes: 3,
  });
});

it('archives a route type after a confirm', async () => {
  const app = await open();
  await app.tap('Archive Frog');
  expect(await app.dialog('Archive "Frog"?')).toHaveTextContent('It disappears from the list. Old activities keep their points.');
  await app.tapIn('Archive "Frog"?', 'Archive');
  await waitFor(() => expect(screen.queryByText('Frog')).not.toBeInTheDocument());
  expect(app.server.types[1]!.routes.map((r) => r.name)).toEqual(['Squirrel']);
});
