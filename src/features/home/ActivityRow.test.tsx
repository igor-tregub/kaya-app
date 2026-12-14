import { render, screen } from '@testing-library/react';
import { makeActivity } from '../../test-fixtures';
import { ActivityRow } from './ActivityRow';

it('shows what, when and the points', () => {
  render(<ActivityRow activity={makeActivity({ date: '2026-12-10', points: 3 })} now={new Date(2026, 11, 11, 9)} />);
  expect(screen.getByText('📚')).toBeInTheDocument();
  expect(screen.getByText('English')).toBeInTheDocument();
  expect(screen.getByText('Yesterday')).toBeInTheDocument();
  expect(screen.getByText('+3')).toBeInTheDocument();
});
