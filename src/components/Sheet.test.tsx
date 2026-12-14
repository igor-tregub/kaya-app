import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { vi } from 'vitest';
import { Sheet } from './Sheet';

it('renders nothing when closed', () => {
  render(<Sheet open={false} title="Add activity" onClose={() => {}}>x</Sheet>);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it('is a modal dialog named by its title, rendered in a portal on body', () => {
  render(<div style={{ transform: 'scale(1)' }}><Sheet open title="Add activity" onClose={() => {}}>x</Sheet></div>);
  const dialog = screen.getByRole('dialog', { name: 'Add activity' });
  expect(dialog).toHaveAttribute('aria-modal', 'true');
  expect(dialog.parentElement?.parentElement).toBe(document.body);
});

it('does not close on scrim tap by default; closes with the X', async () => {
  const onClose = vi.fn();
  render(<Sheet open title="T" onClose={onClose}>x</Sheet>);
  await userEvent.click(screen.getByTestId('sheet-scrim'));
  expect(onClose).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('closes on scrim tap when closeOnScrim', async () => {
  const onClose = vi.fn();
  render(<Sheet open title="T" closeOnScrim onClose={onClose}>x</Sheet>);
  await userEvent.click(screen.getByTestId('sheet-scrim'));
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('closes on Escape', async () => {
  const onClose = vi.fn();
  render(<Sheet open title="T" onClose={onClose}>x</Sheet>);
  await userEvent.keyboard('{Escape}');
  expect(onClose).toHaveBeenCalledTimes(1);
});

it('moves focus in, keeps Tab inside, and returns focus on close', async () => {
  function Harness() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button onClick={() => setOpen(true)}>Open</button>
        <button>Behind</button>
        <Sheet open={open} title="T" onClose={() => setOpen(false)}>
          <input aria-label="name" />
        </Sheet>
      </>
    );
  }
  render(<Harness />);
  const opener = screen.getByRole('button', { name: 'Open' });
  await userEvent.click(opener);
  const dialog = screen.getByRole('dialog');
  expect(dialog.contains(document.activeElement)).toBe(true);

  for (let i = 0; i < 6; i++) {
    await userEvent.tab();
    expect(dialog.contains(document.activeElement)).toBe(true);
  }
  for (let i = 0; i < 6; i++) {
    await userEvent.tab({ shift: true });
    expect(dialog.contains(document.activeElement)).toBe(true);
  }

  await userEvent.click(screen.getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(opener).toHaveFocus();
});

it('locks page scroll while open and restores it', () => {
  const { rerender } = render(<Sheet open title="T" onClose={() => {}}>x</Sheet>);
  expect(document.body.style.position).toBe('fixed');
  rerender(<Sheet open={false} title="T" onClose={() => {}}>x</Sheet>);
  expect(document.body.style.position).toBe('');
});

it('only the top sheet reacts to Escape', async () => {
  const outer = vi.fn();
  const inner = vi.fn();
  render(
    <>
      <Sheet open title="A" onClose={outer}>a</Sheet>
      <Sheet open title="B" onClose={inner}>b</Sheet>
    </>,
  );
  await userEvent.keyboard('{Escape}');
  expect(inner).toHaveBeenCalledTimes(1);
  expect(outer).not.toHaveBeenCalled();
});
