import { render, screen } from '@testing-library/react';
import { PointsBadge } from './PointsBadge';

it('shows the number with a star and a spoken unit', () => {
  render(<PointsBadge value={12} />);
  expect(screen.getByText('12')).toBeInTheDocument();
  expect(screen.getByText('points')).toBeInTheDocument();
});

it('signed shows +3 for positive values only', () => {
  const { rerender } = render(<PointsBadge value={3} signed />);
  expect(screen.getByText('+3')).toBeInTheDocument();
  rerender(<PointsBadge value={0} signed />);
  expect(screen.getByText('0')).toBeInTheDocument();
});
