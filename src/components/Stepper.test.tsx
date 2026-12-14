import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { vi } from 'vitest';
import { Stepper } from './Stepper';

function Harness({ start, min, max, onChange = () => {} }: { start: number; min?: number; max?: number; onChange?: (n: number) => void }) {
  const [value, setValue] = useState(start);
  return (
    <Stepper label="Frog routes" value={value} min={min} max={max} onChange={(n) => { setValue(n); onChange(n); }} />
  );
}

it('is a spinbutton with value, min and max', () => {
  render(<Harness start={2} />);
  const spin = screen.getByRole('spinbutton', { name: 'Frog routes' });
  expect(spin).toHaveAttribute('aria-valuenow', '2');
  expect(spin).toHaveAttribute('aria-valuemin', '0');
  expect(spin).toHaveAttribute('aria-valuemax', '30');
});

it('+ and − change the value and aria-valuenow updates', async () => {
  render(<Harness start={2} />);
  await userEvent.click(screen.getByRole('button', { name: 'Increase Frog routes' }));
  expect(screen.getByRole('spinbutton')).toHaveAttribute('aria-valuenow', '3');
  await userEvent.click(screen.getByRole('button', { name: 'Decrease Frog routes' }));
  await userEvent.click(screen.getByRole('button', { name: 'Decrease Frog routes' }));
  expect(screen.getByRole('spinbutton')).toHaveAttribute('aria-valuenow', '1');
});

it('− at 0 and + at 30 do nothing', async () => {
  const onChange = vi.fn();
  const { unmount } = render(<Harness start={0} onChange={onChange} />);
  await userEvent.click(screen.getByRole('button', { name: 'Decrease Frog routes' }));
  expect(onChange).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Decrease Frog routes' })).toHaveAttribute('aria-disabled', 'true');
  unmount();
  render(<Harness start={30} onChange={onChange} />);
  await userEvent.click(screen.getByRole('button', { name: 'Increase Frog routes' }));
  expect(onChange).not.toHaveBeenCalled();
});

it('spinbutton keys: arrows, Home, End, never beyond the limits', async () => {
  render(<Harness start={5} min={0} max={7} />);
  const spin = screen.getByRole('spinbutton');
  spin.focus();
  await userEvent.keyboard('{ArrowUp}');
  expect(spin).toHaveAttribute('aria-valuenow', '6');
  await userEvent.keyboard('{ArrowRight}{ArrowUp}{ArrowUp}');
  expect(spin).toHaveAttribute('aria-valuenow', '7');
  await userEvent.keyboard('{ArrowDown}');
  expect(spin).toHaveAttribute('aria-valuenow', '6');
  await userEvent.keyboard('{Home}');
  expect(spin).toHaveAttribute('aria-valuenow', '0');
  await userEvent.keyboard('{ArrowDown}');
  expect(spin).toHaveAttribute('aria-valuenow', '0');
  await userEvent.keyboard('{End}');
  expect(spin).toHaveAttribute('aria-valuenow', '7');
});
