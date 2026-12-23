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

it('draws a picture in place of an emoji', () => {
  render(<RoundButton variant="menu" emoji={<svg data-testid="bulb" />} label="English" onClick={() => {}} />);
  expect(screen.getByRole('button', { name: 'English' })).toContainElement(screen.getByTestId('bulb'));
});
