import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { RoundButton } from './RoundButton';

it('is a button named by its visible label', async () => {
  const onClick = vi.fn();
  render(<RoundButton variant="menu" emoji="🎄" label="Tree" onClick={onClick} />);
  await userEvent.click(screen.getByRole('button', { name: 'Tree' }));
  expect(screen.getByText('Tree')).toBeVisible();
  expect(onClick).toHaveBeenCalledTimes(1);
});
