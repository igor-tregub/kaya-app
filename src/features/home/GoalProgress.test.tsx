import { render, screen } from '@testing-library/react';
import { GoalProgress } from './GoalProgress';

const goal = { name: 'Lego castle', cost: 30 };
const fill = () => screen.getByTestId('goal-fill');

it('shows the goal, the numbers and an accessible progress bar', () => {
  render(<GoalProgress balance={12} goal={goal} />);
  expect(screen.getByText('Lego castle')).toBeInTheDocument();
  expect(screen.getByText('12 / 30 ⭐')).toBeInTheDocument();
  const bar = screen.getByRole('progressbar', { name: 'Lego castle' });
  expect(bar).toHaveAttribute('aria-valuetext', '12 of 30 points');
  expect(bar).toHaveAttribute('aria-valuenow', '12');
  expect(bar).toHaveAttribute('aria-valuemax', '30');
  expect(fill().style.width).toBe('40%');
  expect(screen.queryByText(/Ready!/)).not.toBeInTheDocument();
});

it('never shows a negative balance or bar', () => {
  render(<GoalProgress balance={-6} goal={goal} />);
  expect(screen.getByText('0 / 30 ⭐')).toBeInTheDocument();
  expect(fill().style.width).toBe('0%');
});

it('tells her to ask Dad when the goal is reached, and keeps the numbers', () => {
  render(<GoalProgress balance={45} goal={goal} />);
  expect(screen.getByText('Ready! Ask Dad 🎉')).toBeInTheDocument();
  expect(screen.getByText('45 / 30 ⭐')).toBeInTheDocument();
  expect(fill().style.width).toBe('100%');
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '30');
});

it('asks for a new goal and shows the balance when there is none', () => {
  render(<GoalProgress balance={12} goal={null} />);
  expect(screen.getByText('Ask Dad for a new goal!')).toBeInTheDocument();
  expect(screen.getByText('12')).toBeInTheDocument();
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
});

it('floats the points she just earned, but not a loss', () => {
  const { rerender } = render(<GoalProgress balance={-2} goal={goal} />);
  expect(screen.queryByText(/^\+/)).not.toBeInTheDocument();
  rerender(<GoalProgress balance={3} goal={goal} />);
  expect(screen.getByText('+3')).toBeInTheDocument();
  rerender(<GoalProgress balance={1} goal={goal} />);
  expect(screen.queryByText(/^\+/)).not.toBeInTheDocument();
});
