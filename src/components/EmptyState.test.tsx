import { render, screen } from '@testing-library/react';
import { EmptyState } from './EmptyState';

it('shows emoji, text and the action', () => {
  render(<EmptyState emoji="🌱" text="No activities yet" action={<button>Add</button>} />);
  expect(screen.getByText('No activities yet')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument();
  expect(screen.getByText('🌱')).toHaveAttribute('aria-hidden', 'true');
});
