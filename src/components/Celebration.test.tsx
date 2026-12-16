import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { Celebration } from './Celebration';

it('renders nothing when closed', () => {
  render(<Celebration open={false} title="Goal reached!" emoji="🎁" onClose={() => {}} />);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('shows the title and emoji and closes with Continue', async () => {
  const onClose = vi.fn();
  render(<Celebration open title="Goal reached!" emoji="🎁" onClose={onClose} />);
  expect(screen.getByRole('dialog', { name: 'Goal reached!' })).toHaveAttribute('aria-modal', 'true');
  expect(screen.getByText('🎁')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /continue/i }));
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('names what she has reached', () => {
  render(<Celebration open title="Goal reached!" name="Lego" emoji="🎁" onClose={() => {}} />);
  expect(screen.getByRole('dialog', { name: 'Goal reached!' })).toHaveTextContent('Lego');
});

it('closes when tapped anywhere, and on Escape', async () => {
  const onClose = vi.fn();
  render(<Celebration open title="Done" emoji="🎉" onClose={onClose} />);
  await userEvent.click(screen.getByTestId('celebration-overlay'));
  await userEvent.keyboard('{Escape}');
  expect(onClose).toHaveBeenCalledTimes(2);
});

it('focuses Continue on open', () => {
  render(<Celebration open title="Done" emoji="🎉" onClose={() => {}} />);
  expect(screen.getByRole('button', { name: /continue/i })).toHaveFocus();
});

it('shows confetti normally and none under reduced motion', () => {
  const { unmount } = render(<Celebration open title="Done" emoji="🎉" onClose={() => {}} />);
  expect(document.querySelectorAll('[data-confetti]').length).toBeGreaterThan(0);
  unmount();
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') }));
  render(<Celebration open title="Done" emoji="🎉" onClose={() => {}} />);
  expect(document.querySelectorAll('[data-confetti]')).toHaveLength(0);
  vi.unstubAllGlobals();
});
