import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { makeActivity } from '../../test-fixtures';
import { HistoryList } from './HistoryList';

const activities = (n: number) =>
  Array.from({ length: n }, (_, i) => makeActivity({ id: `a-${i}`, name: `Activity ${i}` }));

it('shows 3 of 15, and all 15 after "Show more"', async () => {
  render(<HistoryList activities={activities(15)} />);
  expect(screen.getAllByRole('listitem')).toHaveLength(3);
  await userEvent.click(screen.getByRole('button', { name: 'Show more' }));
  const sheet = screen.getByRole('dialog', { name: 'Recent activities' });
  expect(within(sheet).getAllByRole('listitem')).toHaveLength(15);
});

it('never shows more than 15', async () => {
  render(<HistoryList activities={activities(20)} />);
  await userEvent.click(screen.getByRole('button', { name: 'Show more' }));
  expect(within(screen.getByRole('dialog')).getAllByRole('listitem')).toHaveLength(15);
});

it('shows a friendly line when there is nothing yet', () => {
  render(<HistoryList activities={[]} />);
  expect(screen.getByText('No activities yet — add your first one!')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument();
});
