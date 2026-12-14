import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { SignInScreen } from './SignInScreen';

it('visits /api/signin with a full-page navigation', async () => {
  const visit = vi.fn();
  render(<SignInScreen visit={visit} />);
  expect(screen.getByText('Ask Dad to sign in')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
  expect(visit).toHaveBeenCalledWith('/api/signin');
});
