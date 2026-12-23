import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, vi } from 'vitest';
import type { AppState } from '../../../shared/types';
import { ToastProvider } from '../../components/Toast';
import { createQueryClient } from '../../lib/queryClient';
import { makeState } from '../../test-fixtures';
import { QuizProvider } from '../quiz/QuizProvider';
import { PendingSaveProvider } from '../record/PendingSaveProvider';
import { HomeScreen } from './HomeScreen';
import styles from './HomeScreen.module.css';
import dollStyles from './SceneDoll.module.css';

function Where() {
  return <p data-testid="path">{useLocation().pathname}</p>;
}

function setup(state: Partial<AppState> = {}, props: { onDad?: () => void } = {}) {
  const view = render(
    <QueryClientProvider client={createQueryClient()}>
      <ToastProvider>
        <PendingSaveProvider>
          <QuizProvider>
          <MemoryRouter>
            <Routes>
              <Route path="/" element={<HomeScreen state={makeState(state)} {...props} />} />
              <Route path="*" element={null} />
            </Routes>
            <Where />
          </MemoryRouter>
          </QuizProvider>
        </PendingSaveProvider>
      </ToastProvider>
    </QueryClientProvider>,
  );
  const scene = within(screen.getByTestId('home-scene'));
  return {
    view,
    doll: () => scene.getByRole('button', { name: 'Dress up' }),
    tree: () => scene.getByRole('button', { name: 'Decorate the tree' }),
    clothes: () =>
      [...view.container.querySelectorAll('image[href*="/clothes/"]')].map((i) => i.getAttribute('href')),
  };
}
const path = () => screen.getByTestId('path').textContent;

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('hops, then opens dress-up after 600 ms', () => {
  const { doll } = setup();
  fireEvent.click(doll());
  expect(screen.getByTestId('scene-doll')).toHaveClass(dollStyles.hop!);
  act(() => vi.advanceTimersByTime(599));
  expect(path()).toBe('/');
  act(() => vi.advanceTimersByTime(1));
  expect(path()).toBe('/game/character');
});

it('jiggles, then opens the tree game; a second tap in between changes nothing', () => {
  const { doll, tree } = setup();
  fireEvent.click(tree());
  act(() => vi.advanceTimersByTime(300));
  fireEvent.click(doll());
  expect(screen.getByTestId('scene-doll')).not.toHaveClass(dollStyles.hop!);
  act(() => vi.advanceTimersByTime(300));
  expect(path()).toBe('/game/tree');
});

it('works from a keyboard', () => {
  const { doll } = setup();
  fireEvent.keyDown(doll(), { key: 'Enter' });
  act(() => vi.advanceTimersByTime(600));
  expect(path()).toBe('/game/character');
});

it.each([
  ['Dress up', '/game/character'],
  ['Decorate the tree', '/game/tree'],
])('opens at once under reduced motion (%s)', (name, expected) => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') }));
  const { doll, tree } = setup();
  fireEvent.click(name === 'Dress up' ? doll() : tree());
  expect(path()).toBe(expected);
});

it.each([
  ['Dress up', '/game/character'],
  ['Tree', '/game/tree'],
])('the %s menu button opens %s', (label, expected) => {
  setup();
  fireEvent.click(within(screen.getByRole('navigation')).getByRole('button', { name: label }));
  expect(path()).toBe(expected);
});

it('"Add activity" opens the record sheet from the activity types in the state', () => {
  const english = { id: 'at-1', key: 'english', name: 'English', emoji: '📚', kind: 'flat' as const, points: 2, routes: [] };
  setup({ activityTypes: [english] });
  fireEvent.click(screen.getByRole('button', { name: 'Add activity' }));
  const dialog = screen.getByRole('dialog', { name: 'Add activity' });
  expect(within(dialog).getByRole('button', { name: 'English' })).toBeInTheDocument();
});

it('puts "Add activity" right after the goal and before the activities, not with the games', () => {
  setup();
  const add = screen.getByRole('button', { name: 'Add activity' });
  const follows = Node.DOCUMENT_POSITION_FOLLOWING;
  expect(screen.getByTestId('goal-sign').compareDocumentPosition(add) & follows).toBeTruthy();
  expect(add.compareDocumentPosition(screen.getByRole('region', { name: 'Recent activities' })) & follows).toBeTruthy();
});

it('hands "Dad" to its callback, and it is harmless without one', () => {
  const onDad = vi.fn();
  const { view } = setup({}, { onDad });
  fireEvent.click(screen.getByRole('button', { name: 'Dad' }));
  expect(onDad).toHaveBeenCalledTimes(1);

  view.unmount();
  setup();
  fireEvent.click(screen.getByRole('button', { name: 'Dad' }));
  expect(path()).toBe('/');
});

it('shows exactly the clothes of the state, also nothing', () => {
  const { clothes, view } = setup({ character: { hat: 'crown', glasses: null, dress: 'winter-coat', shoes: null } });
  expect(clothes()).toEqual(['/art/clothes/dress/winter-coat.svg', '/art/clothes/hat/crown.svg']);
  view.unmount();
  expect(setup({ character: { hat: null, glasses: null, dress: null, shoes: null } }).clothes()).toEqual([]);
});

describe('her tree', () => {
  const hung = (view: ReturnType<typeof setup>['view']) =>
    [...view.container.querySelectorAll('image[href*="/art/tree/"]')].map((i) => i.getAttribute('href')!.replace('/art/tree/', ''));

  it('is bare until she has decorated it', () => {
    expect(hung(setup().view)).toEqual(['tree.svg']);
  });

  it('shows exactly what she saved', () => {
    const { view } = setup({
      tree: {
        star: 'red-star',
        hanging: [{ uid: 'a', kind: 'ornament', ornament: 'pizza', size: 'large', x: 0.5, y: 0.5 }],
        tinsel: [null, 'tinsel-blue', null],
        garland: [null, null, 'garland-candy'],
      },
    });
    expect(hung(view)).toEqual([
      'tree.svg', 'tinsel/tinsel-blue-row2.svg', 'garland/garland-candy-row3.svg', 'ornaments/pizza.svg', 'stars/red-star.svg',
    ]);
  });
});

describe('idle motion while the page is hidden', () => {
  afterEach(() => vi.restoreAllMocks());

  it('pauses everything from one flag on the home root', () => {
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    setup();
    const root = screen.getByRole('main');
    expect(root).not.toHaveClass(styles.paused!);
    visibility.mockReturnValue('hidden');
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(root).toHaveClass(styles.paused!);
    visibility.mockReturnValue('visible');
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    expect(root).not.toHaveClass(styles.paused!);
  });
});

it('has Dress up, Tree and English in the games menu, in this order', () => {
  setup();
  const names = within(screen.getByRole('navigation', { name: 'Games' }))
    .getAllByRole('button')
    .map((b) => b.lastChild?.textContent);
  expect(names).toEqual(['Dress up', 'Tree', 'English']);
});
