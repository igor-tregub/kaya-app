import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { Button } from './Button';

it('is type="button" by default and clicks', async () => {
  const onClick = vi.fn();
  render(<Button onClick={onClick} icon="💾">Save</Button>);
  const button = screen.getByRole('button', { name: /save/i });
  expect(button).toHaveAttribute('type', 'button');
  await userEvent.click(button);
  expect(onClick).toHaveBeenCalledTimes(1);
});

it('loading: not activatable by click or keyboard, spinner is labelled', async () => {
  const onClick = vi.fn();
  render(<Button loading onClick={onClick}>Save</Button>);
  const button = screen.getByRole('button', { name: /loading/i });
  expect(screen.getByLabelText('Loading')).toBeInTheDocument();
  expect(button).toHaveAttribute('aria-disabled', 'true');
  await userEvent.click(button);
  button.focus();
  await userEvent.keyboard('{Enter} ');
  expect(onClick).not.toHaveBeenCalled();
});

it('loading keeps the label in the layout so the width stays', () => {
  render(<Button loading>Save</Button>);
  expect(screen.getByText('Save')).toBeInTheDocument();
});

it('disabled does not click', async () => {
  const onClick = vi.fn();
  render(<Button disabled onClick={onClick}>Save</Button>);
  await userEvent.click(screen.getByRole('button'));
  expect(onClick).not.toHaveBeenCalled();
});
