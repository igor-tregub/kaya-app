import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, vi } from 'vitest';
import type { AppState } from '../../../shared/types';
import { makeState } from '../../test-fixtures';
import { HomeScreen } from './HomeScreen';
import styles from './HomeScreen.module.css';
import dollStyles from './SceneDoll.module.css';

function Where() {
  return <p data-testid="path">{useLocation().pathname}</p>;
}

function setup(state: Partial<AppState> = {}, props: { onAddActivity?: () => void; onDad?: () => void } = {}) {
  const view = render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<HomeScreen state={makeState(state)} {...props} />} />
        <Route path="*" element={null} />
      </Routes>
      <Where />
    </MemoryRouter>,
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

it('hands "Add activity" and "Dad" to the callbacks, and they are harmless without one', () => {
  const onAddActivity = vi.fn();
  const onDad = vi.fn();
  const { view } = setup({}, { onAddActivity, onDad });
  fireEvent.click(screen.getByRole('button', { name: 'Add activity' }));
  fireEvent.click(screen.getByRole('button', { name: 'Dad' }));
  expect(onAddActivity).toHaveBeenCalledTimes(1);
  expect(onDad).toHaveBeenCalledTimes(1);

  view.unmount();
  setup();
  fireEvent.click(screen.getByRole('button', { name: 'Add activity' }));
  fireEvent.click(screen.getByRole('button', { name: 'Dad' }));
  expect(path()).toBe('/');
});

it('dresses an undressed saved character in the starter outfit, only for show', () => {
  const state = makeState();
  expect(setup(state).clothes()).toEqual([
    '/art/clothes/dress/winter-coat.svg',
    '/art/clothes/shoes/fluffy-boots.svg',
    '/art/clothes/hat/santa-hat.svg',
  ]);
  expect(state.character).toEqual(makeState().character);
});

it('shows exactly what she saved once she wears anything', () => {
  const { clothes } = setup({ character: { name: '', hat: 'crown', glasses: null, dress: null, shoes: null } });
  expect(clothes()).toEqual(['/art/clothes/hat/crown.svg']);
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
