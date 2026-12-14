import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { IconTile } from './IconTile';

it('is named by its label and reports selection', async () => {
  const onClick = vi.fn();
  const { rerender } = render(<IconTile emoji="📚" label="English" selected={false} onClick={onClick} />);
  const tile = screen.getByRole('button', { name: 'English' });
  expect(tile).toHaveAttribute('aria-pressed', 'false');
  await userEvent.click(tile);
  expect(onClick).toHaveBeenCalled();
  rerender(<IconTile emoji="📚" label="English" selected onClick={onClick} />);
  expect(screen.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText('✓')).toBeInTheDocument();
});

it('has no pressed state when selected is not given', () => {
  render(<IconTile emoji="🎄" label="Tree" onClick={() => {}} />);
  expect(screen.getByRole('button', { name: 'Tree' })).not.toHaveAttribute('aria-pressed');
});
