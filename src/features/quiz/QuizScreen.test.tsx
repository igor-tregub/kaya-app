import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { revealFor } from '../../../shared/quiz';
import { createQueryClient } from '../../lib/queryClient';
import { isPictureLoaded, loadPicture } from '../../lib/loadPicture';
import { speak, stopSpeaking } from '../../lib/speech';
import { makeState } from '../../test-fixtures';
import dollStyles from '../home/SceneDoll.module.css';
import QuizScreen, { type QuizScreenProps } from './QuizScreen';
import { askedWord, bulbCount, cards, litBulbs, rightCard, signText, tapRight, visibleWords, wrongCard } from './quizTestKit';

vi.mock('../../lib/speech', () => ({ speak: vi.fn(), stopSpeaking: vi.fn(), prepareToSpeak: vi.fn() }));
vi.mock('../../lib/loadPicture', () => ({ loadPicture: vi.fn(), isPictureLoaded: vi.fn() }));

const fetchMock = vi.fn();
const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });

beforeEach(() => {
  vi.useFakeTimers();
  vi.mocked(speak).mockClear();
  vi.mocked(stopSpeaking).mockClear();
  vi.mocked(loadPicture).mockResolvedValue(true);
  vi.mocked(isPictureLoaded).mockReturnValue(true);
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (url: string) => json(url.endsWith('/progress') ? [] : {}));
  vi.stubGlobal('fetch', fetchMock);
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const button = (name: RegExp) => screen.getByRole('button', { name });

async function open(props: Partial<QuizScreenProps> = {}) {
  const handlers = { onLit: vi.fn(), onDone: vi.fn(), onDad: vi.fn() };
  const view = render(
    <QueryClientProvider client={createQueryClient()}>
      <QuizScreen target={3} character={makeState().character} {...handlers} {...props} />
    </QueryClientProvider>,
  );
  await wait(10);
  return { ...handlers, view };
}
async function start(props: Partial<QuizScreenProps> = {}) {
  const quiz = await open(props);
  fireEvent.click(button(/start/i));
  return quiz;
}
const answers = () =>
  fetchMock.mock.calls.filter(([url]) => url === '/api/quiz/answers').map(([, init]) => JSON.parse(init.body as string));

it('waits for a tap before it speaks, then asks with four cards', async () => {
  await open();
  expect(signText()).toBe('Word time!');
  expect(screen.queryByRole('group')).not.toBeInTheDocument();
  expect(speak).not.toHaveBeenCalled();

  fireEvent.click(button(/start/i));
  expect(cards()).toHaveLength(4);
  expect(speak).toHaveBeenCalledExactlyOnceWith(signText());
  expect(signText()).toMatch(/^Pick /);
  fireEvent.click(button(/say it again/i));
  expect(speak).toHaveBeenCalledTimes(2);
});

it('asks by itself when she comes from Save, as soon as the pictures are here and Dad is not asking for his PIN', async () => {
  vi.mocked(isPictureLoaded).mockReturnValue(false);
  let arrive = () => {};
  const arrived = new Promise<boolean>((resolve) => (arrive = () => resolve(true)));
  vi.mocked(loadPicture).mockReturnValue(arrived);
  const { view } = await open({ autoStart: true, paused: true });
  expect(signText()).toBe('Word time!');
  expect(screen.queryByRole('button', { name: /start/i })).not.toBeInTheDocument();
  vi.mocked(isPictureLoaded).mockReturnValue(true);
  arrive();
  await wait(10);
  expect(signText()).toBe('Word time!');
  view.rerender(
    <QueryClientProvider client={createQueryClient()}>
      <QuizScreen target={3} character={makeState().character} onLit={vi.fn()} onDone={vi.fn()} onDad={vi.fn()} autoStart />
    </QueryClientProvider>,
  );
  await wait(10);
  expect(cards()).toHaveLength(4);
  expect(speak).toHaveBeenCalledExactlyOnceWith(signText());
});

it('ends after the target number of right answers', async () => {
  const { onLit, onDone } = await start();
  for (let i = 1; i <= 3; i++) {
    tapRight();
    expect(litBulbs()).toBe(i);
    await wait(1499);
    expect(signText()).not.toBe('Great job!');
    await wait(1);
  }
  expect(onLit.mock.calls).toEqual([[1], [2], [3]]);
  expect(signText()).toBe('Great job!');
  expect(speak).toHaveBeenLastCalledWith('Great job!');
  expect(screen.queryByRole('group')).not.toBeInTheDocument();
  expect(document.querySelectorAll('[data-confetti]').length).toBeGreaterThan(0);
  expect(onDone).not.toHaveBeenCalled();
  fireEvent.click(button(/continue/i));
  expect(onDone).toHaveBeenCalledTimes(1);
  expect(answers()).toHaveLength(3);
  expect(answers().every((a) => a.correct)).toBe(true);
});

it('falls without confetti under reduced motion', async () => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') }));
  await open({ startLit: 3 });
  expect(signText()).toBe('Great job!');
  expect(document.querySelectorAll('[data-confetti]')).toHaveLength(0);
});

it('carries on from the bulbs already lit', async () => {
  const { onLit } = await start({ target: 10, startLit: 7 });
  expect([litBulbs(), bulbCount()]).toEqual([7, 10]);
  tapRight();
  expect(onLit).toHaveBeenCalledExactlyOnceWith(8);
});

it('is finished at once, and silent, when every bulb was already lit', async () => {
  const { onDone } = await open({ target: 10, startLit: 10 });
  expect(signText()).toBe('Great job!');
  expect(speak).not.toHaveBeenCalled();
  fireEvent.click(button(/continue/i));
  expect(onDone).toHaveBeenCalledTimes(1);
});

it('counts a fast double tap once, and only the first card tapped', async () => {
  const { onLit } = await start();
  const [right, wrong] = [rightCard(), wrongCard()];
  fireEvent.click(right);
  fireEvent.click(right);
  fireEvent.click(wrong);
  expect(onLit).toHaveBeenCalledTimes(1);
  expect(litBulbs()).toBe(1);
  expect(right).toHaveAttribute('data-state', 'correct');
  expect(wrong).toHaveAttribute('data-state', 'dimmed');
  expect(answers()).toHaveLength(1);
});

it('answers a wrong tap kindly and waits for Next', async () => {
  const { onLit } = await start();
  const asked = askedWord();
  const [right, wrong] = [rightCard(), wrongCard()];
  fireEvent.click(wrong);
  expect(wrong).toHaveAttribute('data-state', 'wrong');
  expect(right).toHaveAttribute('data-state', 'revealed');
  expect(signText()).toBe(revealFor(asked));
  expect(speak).toHaveBeenLastCalledWith(revealFor(asked));
  expect(screen.getByTestId('scene-doll')).toHaveClass(dollStyles.tilt!);
  expect(onLit).not.toHaveBeenCalled();
  expect(litBulbs()).toBe(0);
  expect(answers()).toEqual([{ wordId: asked.id, correct: false }]);
  expect(document.body).not.toHaveTextContent(/wrong|✗/i);

  await wait(10_000);
  expect(signText()).toBe(revealFor(asked));
  fireEvent.click(button(/next/i));
  expect(signText()).toMatch(/^Pick /);
  expect(askedWord().id).not.toBe(asked.id);
});

it('shows no written word on the cards before she answers', async () => {
  await start();
  expect(visibleWords()).toEqual([]);
  tapRight();
  expect(visibleWords()).toEqual(cards().map((c) => c.getAttribute('aria-label')));
  expect(screen.getByTestId('scene-doll')).toHaveClass(dollStyles.hop!);
  await wait(1500);
  expect(visibleWords()).toEqual([]);
  fireEvent.click(wrongCard());
  expect(visibleWords()).toHaveLength(4);
});

it('the doll wears exactly what the state says, also nothing', async () => {
  const worn = () => [...document.querySelectorAll('image[href*="/clothes/"]')].map((i) => i.getAttribute('href'));
  const { view } = await open({ character: { hat: 'crown', glasses: null, dress: 'party-dress', shoes: null } });
  expect(worn()).toEqual(['/art/clothes/dress/party-dress.svg', '/art/clothes/hat/crown.svg']);
  view.unmount();
  await open({ character: { hat: null, glasses: null, dress: null, shoes: null } });
  expect(worn()).toEqual([]);
});

it('says nothing more after leaving in the pause after a right answer', async () => {
  const { view } = await start();
  tapRight();
  vi.mocked(speak).mockClear();
  view.unmount();
  await wait(5000);
  expect(speak).not.toHaveBeenCalled();
  expect(stopSpeaking).toHaveBeenCalled();
});

it('runs to the end without a server', async () => {
  fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
  await open();
  await wait(2000);
  fireEvent.click(button(/start/i));
  for (let i = 0; i < 3; i++) {
    tapRight();
    await wait(1500);
  }
  expect(signText()).toBe('Great job!');
});

it('asks only words whose pictures have loaded', async () => {
  const some = new Set(['dog', 'cat', 'cow', 'pig', 'fox', 'owl', 'bee'].map((id) => `/quiz/${id}.svg`));
  vi.mocked(isPictureLoaded).mockImplementation((src) => some.has(src));
  await start({ target: 10 });
  for (let i = 0; i < 9; i++) {
    for (const img of document.querySelectorAll('[role="group"] img')) expect(some).toContain(img.getAttribute('src'));
    tapRight();
    await wait(1500);
  }
});

it('starts only when whole themes have loaded, so the wrong cards always fit the right one', async () => {
  const some = new Set<string>();
  const add = (...ids: string[]) => ids.forEach((id) => some.add(`/quiz/${id}.svg`));
  // 14 pictures, but only a few of each theme.
  add('dog', 'cat', 'apple', 'banana', 'dress', 'coat', 'bell', 'star', 'football', 'goal', 'door', 'bed', 'kite', 'robot');
  vi.mocked(isPictureLoaded).mockImplementation((src) => some.has(src));
  const arrive: (() => void)[] = [];
  vi.mocked(loadPicture).mockImplementation(() => new Promise((resolve) => arrive.push(() => resolve(true))));
  await open({ target: 10 });
  arrive.shift()!();
  await wait(10);
  expect(button(/start/i)).toHaveAttribute('aria-busy', 'true');

  add('cow', 'pig', 'fox', 'owl', 'bee', 'ant', 'bat', 'hen', 'duck', 'lion');
  arrive.shift()!();
  await wait(10);
  fireEvent.click(button(/start/i));
  const animals = ['dog', 'cat', 'cow', 'pig', 'fox', 'owl', 'bee', 'ant', 'bat', 'hen', 'duck', 'lion'];
  for (let i = 0; i < 9; i++) {
    for (const card of cards()) expect(animals).toContain(card.getAttribute('aria-label'));
    tapRight();
    await wait(1500);
  }
});

it('waits with the next question while Dad enters his PIN', async () => {
  const { view } = await start();
  const quizWith = (paused: boolean) => (
    <QueryClientProvider client={createQueryClient()}>
      <QuizScreen target={3} character={makeState().character} onLit={vi.fn()} onDone={vi.fn()} onDad={vi.fn()} paused={paused} />
    </QueryClientProvider>
  );
  tapRight();
  vi.mocked(speak).mockClear();
  const before = signText();
  view.rerender(quizWith(true));
  await wait(5000);
  expect(signText()).toBe(before);
  expect(visibleWords()).toHaveLength(4);
  expect(speak).not.toHaveBeenCalled();
  view.rerender(quizWith(false));
  await wait(1500);
  expect(visibleWords()).toEqual([]);
  expect(speak).toHaveBeenCalledTimes(1);
});

it('gives up instead of waiting for ever when the pictures do not come', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.mocked(loadPicture).mockResolvedValue(false);
  vi.mocked(isPictureLoaded).mockReturnValue(false);
  await expect(open()).rejects.toThrow('No quiz pictures');
  vi.mocked(loadPicture).mockReturnValue(new Promise(() => {}));
  await open();
  expect(button(/start/i)).toHaveAttribute('aria-busy', 'true');
  await expect(wait(20_000)).rejects.toThrow('No quiz pictures');
});

it('Dad can come in at any time; there is no close button', async () => {
  const { onDad } = await start();
  fireEvent.click(button(/^dad$/i));
  expect(onDad).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('button', { name: /close/i })).not.toBeInTheDocument();
});
