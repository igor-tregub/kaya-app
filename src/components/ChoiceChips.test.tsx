import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { vi } from 'vitest';
import { ChoiceChips } from './ChoiceChips';

const options = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'pick', label: 'Pick day' },
] as const;

function Harness({ onChange = () => {} }: { onChange?: (v: string) => void }) {
  const [value, setValue] = useState<'today' | 'yesterday' | 'pick'>('today');
  return (
    <ChoiceChips
      label="Day"
      options={[...options]}
      value={value}
      onChange={(v) => {
        setValue(v);
        onChange(v);
      }}
    />
  );
}

it('is a radiogroup; the selected chip is checked and shows a check mark', () => {
  render(<Harness />);
  expect(screen.getByRole('radiogroup', { name: 'Day' })).toBeInTheDocument();
  const today = screen.getByRole('radio', { name: /today/i });
  expect(today).toHaveAttribute('aria-checked', 'true');
  expect(today).toHaveTextContent('✓');
  expect(screen.getByRole('radio', { name: 'Yesterday' })).toHaveAttribute('aria-checked', 'false');
});

it('selects on tap', async () => {
  const onChange = vi.fn();
  render(<Harness onChange={onChange} />);
  await userEvent.click(screen.getByRole('radio', { name: 'Yesterday' }));
  expect(onChange).toHaveBeenCalledWith('yesterday');
});

it('roving tabindex and arrow keys move and select, with wrap-around', async () => {
  render(<Harness />);
  const radios = screen.getAllByRole('radio');
  expect(radios.map((r) => r.tabIndex)).toEqual([0, -1, -1]);
  radios[0].focus();
  await userEvent.keyboard('{ArrowRight}');
  expect(screen.getByRole('radio', { name: 'Yesterday' })).toHaveFocus();
  expect(screen.getByRole('radio', { name: 'Yesterday' })).toHaveAttribute('aria-checked', 'true');
  await userEvent.keyboard('{ArrowDown}{ArrowRight}');
  expect(screen.getByRole('radio', { name: /today/i })).toHaveFocus();
  await userEvent.keyboard('{ArrowLeft}');
  expect(screen.getByRole('radio', { name: /pick day/i })).toHaveFocus();
  await userEvent.keyboard('{Home}');
  expect(screen.getByRole('radio', { name: /today/i })).toHaveFocus();
  await userEvent.keyboard('{End}');
  expect(screen.getByRole('radio', { name: /pick day/i })).toHaveFocus();
});

it('onPress reports taps and Enter, not arrow keys', async () => {
  const onPress = vi.fn();
  render(<ChoiceChips label="Day" options={[...options]} value="today" onChange={() => {}} onPress={onPress} />);
  screen.getByRole('radio', { name: /today/i }).focus();
  await userEvent.keyboard('{ArrowRight}');
  expect(onPress).not.toHaveBeenCalled();
  await userEvent.keyboard('{Enter}');
  expect(onPress).toHaveBeenLastCalledWith('yesterday');
  await userEvent.click(screen.getByRole('radio', { name: /pick day/i }));
  expect(onPress).toHaveBeenLastCalledWith('pick');
});
