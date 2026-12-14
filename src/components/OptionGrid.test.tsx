import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, vi } from 'vitest';
import { speak } from '../lib/speech';
import { OptionGrid } from './OptionGrid';

vi.mock('../lib/speech', () => ({ speak: vi.fn() }));

const options = [
  { id: 'red', label: 'red', render: () => <span>R</span> },
  { id: 'blue', label: 'blue', render: () => <span>B</span> },
];

beforeEach(() => vi.mocked(speak).mockClear());

it('allowNone renders None first; tapping it calls onChange(null)', async () => {
  const onChange = vi.fn();
  render(<OptionGrid label="Hat" options={options} value="red" allowNone onChange={onChange} />);
  const radios = screen.getAllByRole('radio');
  expect(radios[0]).toHaveAccessibleName('None');
  await userEvent.click(radios[0]);
  expect(onChange).toHaveBeenCalledWith(null);
});

it('value null selects None when allowed', () => {
  render(<OptionGrid label="Hat" options={options} value={null} allowNone onChange={() => {}} />);
  expect(screen.getByRole('radio', { name: 'None' })).toHaveAttribute('aria-checked', 'true');
});

it('has no None cell by default', () => {
  render(<OptionGrid label="Hat" options={options} value={null} onChange={() => {}} />);
  expect(screen.queryByRole('radio', { name: 'None' })).not.toBeInTheDocument();
  expect(screen.getAllByRole('radio')).toHaveLength(2);
});

it('selected option is checked with a check badge', () => {
  render(<OptionGrid label="Hat" options={options} value="blue" onChange={() => {}} />);
  expect(screen.getByRole('radio', { name: 'blue' })).toHaveAttribute('aria-checked', 'true');
  expect(screen.getByRole('radio', { name: 'red' })).toHaveAttribute('aria-checked', 'false');
  expect(screen.getByText('✓')).toBeInTheDocument();
});

it('speakLabel speaks the name on tap', async () => {
  const onChange = vi.fn();
  render(<OptionGrid label="Colour" options={options} value={null} speakLabel onChange={onChange} />);
  await userEvent.click(screen.getByRole('radio', { name: 'red' }));
  expect(speak).toHaveBeenCalledWith('red');
  expect(onChange).toHaveBeenCalledWith('red');
});

it('does not speak without speakLabel', async () => {
  render(<OptionGrid label="Hat" options={options} value={null} onChange={() => {}} />);
  await userEvent.click(screen.getByRole('radio', { name: 'red' }));
  expect(speak).not.toHaveBeenCalled();
});

it('arrow keys move through the cells', async () => {
  const onChange = vi.fn();
  render(<OptionGrid label="Hat" options={options} value={null} allowNone onChange={onChange} />);
  screen.getByRole('radio', { name: 'None' }).focus();
  await userEvent.keyboard('{ArrowRight}');
  expect(onChange).toHaveBeenLastCalledWith('red');
  expect(screen.getByRole('radio', { name: 'red' })).toHaveFocus();
});
