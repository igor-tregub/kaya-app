import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, vi } from 'vitest';
import { App } from './App';
import { resetSignInRequired } from './lib/api';

const fetchMock = vi.fn();
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  resetSignInRequired();
  window.history.pushState({}, '', '/');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('sets the winter theme and shows the balance once the state loads', async () => {
  fetchMock.mockResolvedValue(json(200, { child: { id: 'c', name: 'Kaya' }, balance: 12, goal: null }));
  render(<App />);
  expect(document.documentElement.dataset.theme).toBe('winter');
  expect(await screen.findByText('12')).toBeInTheDocument();
});

it('shows "Ask Dad to sign in", not the offline message, on a sign-in problem', async () => {
  fetchMock.mockResolvedValue(json(403, { error: 'access_denied' }));
  render(<App />);
  expect(await screen.findByText('Ask Dad to sign in')).toBeInTheDocument();
  expect(screen.queryByText('No internet')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
});

it('shows "No internet" with a working "Try again" button', async () => {
  fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
  render(<App />);
  expect(await screen.findByText('No internet', undefined, { timeout: 5000 })).toBeInTheDocument();
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(json(200, { child: { id: 'c', name: 'Kaya' }, balance: 3, goal: null }));
  await userEvent.click(screen.getByRole('button', { name: /try again/i }));
  expect(await screen.findByText('3')).toBeInTheDocument();
});

it('shows a friendly message on a server error', async () => {
  fetchMock.mockResolvedValue(json(500, { error: 'boom' }));
  render(<App />);
  expect(await screen.findByText(/Something went wrong/)).toBeInTheDocument();
});

it('shows "Coming soon" with a Home button for a game that is not registered', async () => {
  window.history.pushState({}, '', '/game/nope');
  fetchMock.mockResolvedValue(json(200, { child: { id: 'c', name: 'Kaya' }, balance: 12, goal: null }));
  render(<App />);
  expect(await screen.findByText('Coming soon')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('link', { name: /home/i }));
  await waitFor(() => expect(screen.queryByText('Coming soon')).not.toBeInTheDocument());
  expect(window.location.pathname).toBe('/');
});

it('sends unknown URLs home', async () => {
  window.history.pushState({}, '', '/somewhere/odd');
  fetchMock.mockResolvedValue(json(200, { child: { id: 'c', name: 'Kaya' }, balance: 12, goal: null }));
  render(<App />);
  await waitFor(() => expect(window.location.pathname).toBe('/'));
});
