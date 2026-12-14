import { screen, waitFor } from '@testing-library/react';
import { afterEach } from 'vitest';
import { path, setupTestApp, tearDownTestApp } from '../testApp';
import { offline } from '../testServer';

afterEach(tearDownTestApp);

const PUT = 'PUT /api/father/pin';

it('changes the PIN after entering it twice', async () => {
  const app = setupTestApp();
  await app.openAsFather('/dad/pin');
  await screen.findByText('Choose a new 4-digit PIN');
  await app.user.keyboard('5678{Enter}');
  await screen.findByText('Enter the PIN again');
  await app.user.keyboard('5679{Enter}');
  await screen.findByText('The two PINs were different. Start again.');
  expect(app.server.callsTo(PUT)).toHaveLength(0);
  await app.user.keyboard('5678{Enter}');
  await screen.findByText('Enter the PIN again');
  await app.user.keyboard('5678{Enter}');
  await app.tap('Save new PIN');
  await app.saved('PIN changed');
  expect(app.server.pin).toBe('5678');
  await waitFor(() => expect(path()).toBe('/dad'));
});

it('Enter on the focused "Menu" link follows it', async () => {
  const app = setupTestApp();
  await app.openAsFather('/dad/pin');
  await screen.findByText('Choose a new 4-digit PIN');
  screen.getByRole('link', { name: /Menu/ }).focus();
  await app.user.keyboard('{Enter}');
  await waitFor(() => expect(path()).toBe('/dad'));
});

it('keeps the chosen PIN when the request fails', async () => {
  const app = setupTestApp();
  await app.openAsFather('/dad/pin');
  app.server.script[PUT] = [offline()];
  await screen.findByText('Choose a new 4-digit PIN');
  await app.user.keyboard('5678{Enter}');
  await screen.findByText('Enter the PIN again');
  await app.user.keyboard('5678{Enter}');
  await app.tap('Save new PIN');
  await waitFor(() => expect(app.toast()).toHaveTextContent('No internet.'));
  await app.tap('Save new PIN');
  await app.saved('PIN changed');
  expect(app.server.pin).toBe('5678');
});
