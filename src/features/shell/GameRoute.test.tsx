import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, vi } from 'vitest';
import { games } from '../registry';
import { GameRoute } from './GameRoute';

const tree = games.find((g) => g.id === 'tree')!;
const open = (id: string) =>
  render(
    <MemoryRouter initialEntries={[`/game/${id}`]}>
      <Routes>
        <Route path="/game/:id" element={<GameRoute />} />
        <Route path="/" element={<p>home</p>} />
      </Routes>
    </MemoryRouter>,
  );
afterEach(() => vi.restoreAllMocks());

it('a game that is not there yet is "Coming soon"', async () => {
  open('character');
  expect(screen.getByRole('heading', { name: 'Coming soon' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('link', { name: /Home/ }));
  expect(screen.getByText('home')).toBeInTheDocument();
});

it('a game that could not be loaded can be tried again', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  const load = vi.spyOn(tree, 'load').mockRejectedValueOnce(new Error('no network')).mockResolvedValue({ default: () => <p>the game</p> });
  open('tree');
  expect(await screen.findByRole('heading', { name: 'No internet' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('the game')).toBeInTheDocument();
  expect(load.mock.calls.length).toBeGreaterThanOrEqual(2);
});
