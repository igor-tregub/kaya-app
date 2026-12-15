import { afterEach, vi } from 'vitest';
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

it('names a climbing activity without its routes, on the card and in the sheet', async () => {
  const climbing = makeActivity({
    id: 'climb',
    key: 'climbing',
    name: 'Climbing',
    details: { kind: 'routes', routes: [{ routeTypeId: 'rt-frog', name: 'Frog', points: 1, perRoutes: 1, count: 2 }] },
  });
  render(<HistoryList activities={[climbing, ...activities(4)]} />);
  expect(screen.getByText('Climbing')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Show more' }));
  expect(within(screen.getByRole('dialog')).getByText('Climbing')).toBeInTheDocument();
  expect(screen.queryByText(/Frog/)).not.toBeInTheDocument();
});

describe('"Show more" only when there is more to see', () => {
  afterEach(() => vi.restoreAllMocks());
  const more = () => screen.queryByRole('button', { name: 'Show more' });

  it('is absent when 3 or fewer rows are all shown in full', () => {
    render(<HistoryList activities={activities(3)} />);
    expect(more()).not.toBeInTheDocument();
  });

  it('is there when there are more rows than the preview shows', () => {
    render(<HistoryList activities={activities(4)} />);
    expect(more()).toBeInTheDocument();
  });

  it('is there when a description is cut off', () => {
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(40);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(20);
    render(<HistoryList activities={activities(2)} />);
    expect(more()).toBeInTheDocument();
  });

  it('is there when the card hides rows it has no room for', () => {
    const real = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) =>
      el.tagName === 'LI' && el.textContent?.includes('Activity 2')
        ? ({ display: 'none' } as CSSStyleDeclaration)
        : real(el, pseudo),
    );
    render(<HistoryList activities={activities(3)} />);
    expect(more()).toBeInTheDocument();
  });
});
