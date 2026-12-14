import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { lazy, Suspense } from 'react';
import { vi } from 'vitest';
import { ErrorBoundary } from './ErrorBoundary';

function Broken(): never {
  throw new Error('render failed');
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

it('shows "Something went wrong" with a button that loads the app again', async () => {
  const reload = vi.fn();
  render(
    <ErrorBoundary reload={reload}>
      <Broken />
    </ErrorBoundary>,
  );
  expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /start again/i }));
  expect(reload).toHaveBeenCalledTimes(1);
});

it('catches a chunk that failed to load', async () => {
  const Chunk = lazy(() => Promise.reject(new TypeError('Failed to fetch dynamically imported module')));
  render(
    <ErrorBoundary>
      <Suspense fallback="loading">
        <Chunk />
      </Suspense>
    </ErrorBoundary>,
  );
  expect(await screen.findByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument();
});

it('renders its children when nothing fails', () => {
  render(<ErrorBoundary>fine</ErrorBoundary>);
  expect(screen.getByText('fine')).toBeInTheDocument();
});
