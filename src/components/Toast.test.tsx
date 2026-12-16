import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, vi } from 'vitest';
import { Sheet } from './Sheet';
import { Celebration } from './Celebration';
import { ToastProvider } from './Toast';
import { useToast } from './toast-context';

let toast: ReturnType<typeof useToast>;
function Grab() {
  toast = useToast();
  return null;
}
const setup = () => render(<ToastProvider><Grab /></ToastProvider>);

beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => vi.useRealTimers());

it('success is announced politely and auto-hides after 2500 ms', () => {
  setup();
  act(() => toast.success('Saved! ⭐ +3'));
  expect(screen.getByRole('status')).toHaveTextContent('Saved! ⭐ +3');
  act(() => void vi.advanceTimersByTime(2499));
  expect(screen.getByText(/Saved!/)).toBeInTheDocument();
  act(() => void vi.advanceTimersByTime(2));
  expect(screen.queryByText(/Saved!/)).not.toBeInTheDocument();
});

it('attention is an alert, stays, shows its action, and is dismissed by it', async () => {
  const retry = vi.fn();
  setup();
  act(() => toast.attention('No internet.', { label: 'Try again 🔄', onClick: retry }));
  expect(screen.getByRole('alert')).toHaveTextContent('No internet.');
  act(() => void vi.advanceTimersByTime(60_000));
  expect(screen.getByText('No internet.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /try again/i }));
  expect(retry).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('No internet.')).not.toBeInTheDocument();
});

it('only the named attention toast is dismissed, and a success can leave it on screen', () => {
  setup();
  let mine = 0;
  act(() => void (mine = toast.attention('Mine')));
  act(() => void toast.attention('Not saved yet.'));
  act(() => toast.dismiss(mine));
  act(() => toast.success('Drag it!', { keepAttention: true }));
  expect(screen.getByText('Not saved yet.')).toBeInTheDocument();
  expect(screen.getByText('Drag it!')).toBeInTheDocument();
  act(() => toast.dismiss());
  expect(screen.queryByText('Not saved yet.')).not.toBeInTheDocument();
});

it('attention can be dismissed without an action', async () => {
  setup();
  act(() => toast.attention('Something went wrong.'));
  await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  expect(screen.queryByText('Something went wrong.')).not.toBeInTheDocument();
});

it('a new toast replaces the previous one of the same kind, and restarts the timer', () => {
  setup();
  act(() => toast.success('First'));
  act(() => void vi.advanceTimersByTime(2000));
  act(() => toast.success('Second'));
  expect(screen.queryByText('First')).not.toBeInTheDocument();
  act(() => void vi.advanceTimersByTime(2000));
  expect(screen.getByText('Second')).toBeInTheDocument();
  act(() => toast.attention('A'));
  act(() => toast.attention('B'));
  expect(screen.queryByText('A')).not.toBeInTheDocument();
  expect(screen.getByText('B')).toBeInTheDocument();
});

it('a success clears a showing attention toast', () => {
  setup();
  act(() => toast.attention('No internet.'));
  act(() => toast.success('Saved!'));
  expect(screen.queryByText('No internet.')).not.toBeInTheDocument();
  expect(screen.getByText('Saved!')).toBeInTheDocument();
});

it('publishes --toast-clearance while a toast shows and removes it after', () => {
  setup();
  act(() => toast.attention('Offline'));
  expect(document.documentElement.style.getPropertyValue('--toast-clearance')).not.toBe('');
  act(() => toast.success('Saved!'));
  act(() => void vi.advanceTimersByTime(3000));
  expect(document.documentElement.style.getPropertyValue('--toast-clearance')).toBe('');
});

it('a low success stays clear of the goal sign, and sheets keep no room for it at the top', () => {
  setup();
  act(() => toast.success('Saved! ⭐ +4', { low: true }));
  expect(screen.getByRole('status')).toHaveTextContent('Saved! ⭐ +4');
  expect(screen.getByRole('status')).toHaveAttribute('data-place', 'low');
  expect(document.documentElement.style.getPropertyValue('--toast-clearance')).toBe('');
  act(() => toast.success('Deleted'));
  expect(screen.getByRole('status')).toHaveAttribute('data-place', 'top');
  expect(document.documentElement.style.getPropertyValue('--toast-clearance')).not.toBe('');
});

it('keeps the live regions mounted so announcements are reliable', () => {
  setup();
  expect(screen.getByRole('status')).toBeInTheDocument();
  expect(screen.getByRole('alert')).toBeInTheDocument();
});

it('Tab can reach a toast action while a sheet is open', async () => {
  const retry = vi.fn();
  render(
    <ToastProvider>
      <Grab />
      <Sheet open title="T" onClose={() => {}}>x</Sheet>
    </ToastProvider>,
  );
  act(() => toast.attention('Offline', { label: 'Try again', onClick: retry }));
  const again = screen.getByRole('button', { name: 'Try again' });
  for (let i = 0; i < 4 && document.activeElement !== again; i++) await userEvent.tab();
  expect(again).toHaveFocus();
});

it('useToast outside a provider fails loudly', () => {
  const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(() => render(<Grab />)).toThrow(/ToastProvider/);
  spy.mockRestore();
});

it('Tab does not reach toast buttons hidden beneath a Celebration', async () => {
  render(
    <ToastProvider>
      <Grab />
      <Celebration open title="Done" emoji="🎉" onClose={() => {}} />
    </ToastProvider>,
  );
  act(() => toast.attention('Offline', { label: 'Try again', onClick: () => {} }));
  for (let i = 0; i < 4; i++) {
    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Try again' })).not.toHaveFocus();
    expect(screen.getByRole('button', { name: 'Dismiss' })).not.toHaveFocus();
  }
});

it('dismiss removes the attention toast', () => {
  setup();
  act(() => toast.attention('No internet.', { label: 'Try again', onClick: () => {} }));
  act(() => toast.dismiss());
  expect(screen.queryByText('No internet.')).not.toBeInTheDocument();
});
