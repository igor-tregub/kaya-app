import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { AddActivityPlank } from './AddActivityPlank';

it('is one button named "Add activity"', async () => {
  const onClick = vi.fn();
  render(<AddActivityPlank onClick={onClick} />);
  await userEvent.click(screen.getByRole('button', { name: 'Add activity' }));
  expect(onClick).toHaveBeenCalledTimes(1);
});
