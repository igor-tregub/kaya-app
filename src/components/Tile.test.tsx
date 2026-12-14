import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { Tile } from './Tile';

it('is a plain card with a heading when not clickable', () => {
  render(<Tile title="Rules" emoji="📋">body</Tile>);
  expect(screen.getByRole('heading', { name: 'Rules' })).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  expect(screen.getByText('body')).toBeInTheDocument();
});

it('is one button with an Edit chip when clickable', async () => {
  const onClick = vi.fn();
  render(<Tile title="My tree" emoji="🎄" onClick={onClick} editChip>x</Tile>);
  const tile = screen.getByRole('button', { name: /my tree/i });
  expect(tile).toHaveTextContent('Edit');
  await userEvent.click(tile);
  expect(onClick).toHaveBeenCalled();
});
