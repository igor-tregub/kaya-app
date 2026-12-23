import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { resetSignInRequired } from '../../lib/api';
import { prepareToSpeak, speak } from '../../lib/speech';
import { path, setupTestApp, tearDownTestApp } from '../father/testApp';
import { offline, type TestServer } from '../father/testServer';
import { STORAGE_KEY } from '../record/pendingSave';
import { BONUS_QUIZ_KEY } from './bonusQuizStorage';
import { DAILY_QUIZ_KEY } from './dailyQuizStore';
import { bulbCount, litBulbs, signText, tapRight } from './quizTestKit';

// The whole app against a test server: when a quiz opens, and when it must not.

const crash = vi.hoisted(() => ({ now: false }));
vi.mock('../../lib/speech', () => ({ speak: vi.fn(), stopSpeaking: vi.fn(), prepareToSpeak: vi.fn() }));
vi.mock('../../lib/loadPicture', () => ({
  loadPicture: () => Promise.resolve(!crash.now),
  isPictureLoaded: () => !crash.now,
}));

const DONE = 'POST /api/quiz/daily-complete';
const SAVE = 'POST /api/activities';

beforeEach(() => {
  crash.now = false;
});
afterEach(tearDownTestApp);

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const home = () => screen.findByRole('button', { name: 'Add activity' });
const quiz = () => screen.findByTestId('quiz-sign-text');
const noQuiz = () => expect(screen.queryByTestId('quiz-sign-text')).not.toBeInTheDocument();
const dailyDue = (server: TestServer) => {
  server.needsDailyQuiz = true;
};

type App = ReturnType<typeof setupTestApp>;

async function play(app: App, rightAnswers: number) {
  await waitFor(() => expect(screen.getByRole('button', { name: /^start/i })).not.toHaveAttribute('aria-busy'));
  await app.tap(/^start/i);
  await answer(rightAnswers);
}
async function answer(rightAnswers: number) {
  for (let i = 0; i < rightAnswers; i++) {
    tapRight();
    await wait(1500);
  }
}
/** The first question is here without a tap on Start. */
async function asksAtOnce() {
  await waitFor(() => expect(signText()).toMatch(/^Pick /));
  expect(screen.queryByRole('button', { name: /^start/i })).not.toBeInTheDocument();
}
const start = () => screen.findByRole('button', { name: /^start/i });
async function saveEnglish(app: App) {
  await app.tap('Add activity');
  await app.tapIn('Add activity', 'English');
  await app.tapIn(/English/, 'Save');
}
/** Memory is gone, only localStorage stays. */
function reload(app: App) {
  cleanup();
  resetSignInRequired();
  app.open();
}

describe('the daily quiz', () => {
  it('comes first on a new day, has 10 bulbs, and leads home', async () => {
    const app = setupTestApp(dailyDue);
    app.open();
    expect(await quiz()).toHaveTextContent('Word time!');
    expect(bulbCount()).toBe(10);
    expect(screen.queryByRole('button', { name: 'Add activity' })).not.toBeInTheDocument();
    await play(app, 10);
    expect(signText()).toBe('Great job!');
    await app.tap(/continue/i);
    await home();
    noQuiz();
    await waitFor(() => expect(app.server.callsTo(DONE)).toHaveLength(1));
    expect(app.server.callsTo(DONE)[0]!.body).toEqual({ date: '2026-12-11' });
  });

  it('does not come back when the server never heard that it is done', async () => {
    const app = setupTestApp(dailyDue);
    app.server.script[DONE] = [offline(), offline()];
    app.open();
    await quiz();
    await play(app, 10);
    await app.tap(/continue/i);
    await home();
    reload(app);
    await home();
    await wait(2000);
    noQuiz();
    expect(app.server.callsTo(DONE)).toHaveLength(2);
    act(() => void window.dispatchEvent(new Event('online')));
    await waitFor(() => expect(app.server.callsTo(DONE)).toHaveLength(3));
    await wait(100);
    act(() => void window.dispatchEvent(new Event('online')));
    await wait(100);
    expect(app.server.callsTo(DONE)).toHaveLength(3);
  });

  it('keeps the lit bulbs when the app is closed, but not for another day', async () => {
    const app = setupTestApp(dailyDue);
    app.open();
    await quiz();
    await play(app, 4);
    reload(app);
    await quiz();
    expect(litBulbs()).toBe(4);
    cleanup();
    vi.setSystemTime(new Date(2026, 11, 12, 9, 0, 0));
    app.open();
    await quiz();
    expect(litBulbs()).toBe(0);
  });

  it('waits behind an open "Add activity" window when it becomes due', async () => {
    const app = setupTestApp();
    app.open();
    await app.tap('Add activity');
    app.server.needsDailyQuiz = true;
    app.hide();
    app.hide(false);
    await wait(100);
    expect(await app.dialog('Add activity')).toBeInTheDocument();
    noQuiz();
    await app.tapIn('Add activity', 'Close');
    await quiz();
    expect(bulbCount()).toBe(10);
  });

  it('comes at midnight when the app stays open', async () => {
    const app = setupTestApp();
    vi.setSystemTime(new Date(2026, 11, 11, 23, 59, 50));
    app.open();
    await home();
    app.server.needsDailyQuiz = true;
    await wait(12_000);
    await quiz();
  });

  it('replaces the bonus quiz of a save made while it was due', async () => {
    const app = setupTestApp();
    app.open();
    await app.tap('Add activity');
    app.server.needsDailyQuiz = true;
    app.hide();
    app.hide(false);
    await wait(100);
    await app.tapIn('Add activity', 'English');
    await app.tapIn(/English/, 'Save');
    await app.saved('Saved! ⭐ +2');
    await asksAtOnce();
    expect(bulbCount()).toBe(10);
    await answer(10);
    await app.tap(/continue/i);
    await home();
    await wait(2000);
    noQuiz();
  });
});

describe('the bonus quiz', () => {
  it('asks at once after a save, with 3 bulbs, and does not touch the daily one', async () => {
    const app = setupTestApp();
    app.open();
    await saveEnglish(app);
    await app.saved('Saved! ⭐ +2');
    // Not a moment of home in between.
    expect(screen.queryByRole('button', { name: 'Add activity' })).not.toBeInTheDocument();
    await asksAtOnce();
    expect(vi.mocked(speak)).toHaveBeenLastCalledWith(signText());
    expect(bulbCount()).toBe(3);
    await answer(3);
    await app.tap(/continue/i);
    await home();
    await wait(2000);
    noQuiz();
    expect(app.server.callsTo(DONE)).toHaveLength(0);
  });

  it('also follows a save that went through later, from the toast', async () => {
    const app = setupTestApp();
    app.server.script[SAVE] = [offline()];
    app.open();
    await saveEnglish(app);
    await waitFor(() => expect(app.toast()).toHaveTextContent('No internet.'));
    await app.tapIn(/English/, 'Close');
    await wait(1500);
    noQuiz();
    await app.user.click(within(app.toast()).getByRole('button', { name: 'Try again 🔄' }));
    await app.saved('Saved! ⭐ +2');
    await asksAtOnce();
    expect(bulbCount()).toBe(3);
  });

  it('waits until Dad has left his menu when the save went through there', async () => {
    const app = setupTestApp();
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ clientId: 'c-1', activityTypeId: 'at-english', date: '2026-12-10', balanceBefore: 0, title: '📚 English' }),
    );
    await app.openAsFather();
    await screen.findByText(/Not saved yet: /);
    await app.user.click(screen.getAllByRole('button', { name: 'Try again 🔄' })[0]!);
    await app.saved('Saved! ⭐ +2');
    await wait(3000);
    noQuiz();
    expect(path()).toBe('/dad');
    await app.tap('Done');
    await start();
    expect(bulbCount()).toBe(3);
  });

  it.each([
    ['character', 'Wardrobe', 'crown'],
    ['tree', 'Ornament box', null],
  ])('asks at once after the %s is saved', async (game, box, choice) => {
    const app = setupTestApp();
    app.open(`/game/${game}`);
    await screen.findByRole('region', { name: box });
    await act(async () => {});
    if (choice) await app.user.click(await screen.findByRole('radio', { name: choice }));
    else {
      await app.user.click(screen.getByRole('tab', { name: 'Ornaments' }));
      await app.tap('pizza');
    }
    await app.tap('Save');
    await app.saved('Saved!');
    await asksAtOnce();
    expect(path()).toBe('/');
    await answer(3);
    await app.tap(/continue/i);
    await home();
    noQuiz();
  });

  it('has Start again after Dad was there or the app was closed', async () => {
    const app = setupTestApp();
    app.open();
    await saveEnglish(app);
    await asksAtOnce();
    await app.tap('Dad');
    await app.typePin('1234');
    await app.tap('Done');
    await start();
    reload(app);
    await start();
  });
});

describe('the points of an activity', () => {
  const points = () => screen.getByText(/ \/ 30 ⭐/).textContent;

  it('go up at home after the quiz, where she can see it', async () => {
    const app = setupTestApp((s) => {
      s.goal = { name: 'Lego', cost: 30 };
      s.spent = -5;
    });
    app.open();
    await saveEnglish(app);
    await asksAtOnce();
    await answer(3);
    await app.tap(/continue/i);
    await home();
    expect(points()).toBe('5 / 30 ⭐');
    expect(screen.getByTestId('goal-sign')).not.toHaveTextContent('+2');
    await wait(700);
    expect(points()).toBe('7 / 30 ⭐');
    expect(screen.getByTestId('goal-sign')).toHaveTextContent('+2');
    // Once: not again after a game.
    await app.user.click(within(screen.getByRole('navigation', { name: 'Games' })).getByRole('button', { name: 'Dress up' }));
    await screen.findByRole('region', { name: 'Wardrobe' });
    await app.tap('Home');
    await home();
    expect(points()).toBe('7 / 30 ⭐');
  });
});

it('a save from the toast does not interrupt a quiz on the screen; its celebration comes afterwards', async () => {
  const app = setupTestApp((s) => {
    s.needsDailyQuiz = true;
    s.goal = { name: 'Lego', cost: 2 };
  });
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ clientId: 'c-1', activityTypeId: 'at-english', date: '2026-12-10', balanceBefore: 0, title: '📚 English' }),
  );
  app.open();
  await quiz();
  await play(app, 2);
  const question = signText();
  await app.user.click(within(app.toast()).getByRole('button', { name: 'Try again 🔄' }));
  await app.saved('Saved! ⭐ +2');
  expect(signText()).toBe(question);
  await wait(1300);
  expect(signText()).toBe(question);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  for (let i = 0; i < 8; i++) {
    tapRight();
    await wait(1500);
  }
  await app.tap(/continue/i);
  await app.tapIn('Goal reached!', /continue/i);
  await home();
  await wait(2000);
  noQuiz();
  expect(screen.getByText('2 / 2 ⭐')).toBeInTheDocument();
});

describe('after the quiz could not load', () => {
  async function failOnce() {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    crash.now = true;
    const app = setupTestApp(dailyDue);
    app.open();
    await home();
    crash.now = false;
    await wait(3000);
    noQuiz();
    return app;
  }

  it('it is tried again when the internet returns', async () => {
    await failOnce();
    act(() => void window.dispatchEvent(new Event('online')));
    await quiz();
  });

  it('it is tried again after the next save', async () => {
    const app = await failOnce();
    await saveEnglish(app);
    await asksAtOnce();
  });

  it('it is tried again the next day', async () => {
    const app = await failOnce();
    vi.setSystemTime(new Date(2026, 11, 12, 9, 0, 0));
    app.hide();
    app.hide(false);
    await quiz();
  });
});

describe('a bonus quiz she has not finished', () => {
  async function saveAndPlay(app: App, rightAnswers: number) {
    app.open();
    await saveEnglish(app);
    await app.saved('Saved! ⭐ +2');
    await asksAtOnce();
    await answer(rightAnswers);
  }

  it('is still there, with its lights, after the app was closed', async () => {
    const app = setupTestApp();
    await saveAndPlay(app, 1);
    reload(app);
    await quiz();
    expect([litBulbs(), bulbCount()]).toEqual([1, 3]);
    await play(app, 2);
    await app.tap(/continue/i);
    await home();
    reload(app);
    await home();
    await wait(2000);
    noQuiz();
  });

  it('stays away after Dad skipped it, also when the app is opened again', async () => {
    const app = setupTestApp();
    await saveAndPlay(app, 1);
    await app.tap('Dad');
    await app.typePin('1234');
    await app.tap('Skip quiz');
    await app.tap('Done');
    await home();
    reload(app);
    await home();
    await wait(2000);
    noQuiz();
  });

  it('is followed by another one when something is saved meanwhile', async () => {
    const app = setupTestApp();
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ clientId: 'c-1', activityTypeId: 'at-english', date: '2026-12-10', balanceBefore: 0, title: '📚 English' }),
    );
    localStorage.setItem(BONUS_QUIZ_KEY, JSON.stringify({ lit: 0, again: false }));
    app.open();
    await quiz();
    await play(app, 2);
    await app.user.click(within(app.toast()).getByRole('button', { name: 'Try again 🔄' }));
    await app.saved('Saved! ⭐ +2');
    expect(litBulbs()).toBe(2);
    tapRight();
    await wait(1500);
    await app.tap(/continue/i);
    await asksAtOnce();
    expect([litBulbs(), bulbCount()]).toEqual([0, 3]);
    await answer(3);
    await app.tap(/continue/i);
    await home();
    await wait(2000);
    noQuiz();
  });
});

describe('Dad', () => {
  const card = () => screen.findByRole('region', { name: 'English quiz: not finished yet' });

  it('reaches his menu without answering; the quiz is back when he leaves', async () => {
    const app = setupTestApp(dailyDue);
    app.open();
    await quiz();
    await app.tap('Dad');
    await app.typePin('1234');
    expect(await card()).toBeInTheDocument();
    noQuiz();
    await app.tap('Done');
    await quiz();
    expect(app.server.callsTo(DONE)).toHaveLength(0);
  });

  it('can skip it for the rest of the day', async () => {
    const app = setupTestApp(dailyDue);
    app.server.script[DONE] = [offline()];
    await app.openAsFather();
    await card();
    await app.tap('Skip quiz');
    await waitFor(() => expect(screen.queryByText(/not finished yet/)).not.toBeInTheDocument());
    await app.tap('Done');
    await home();
    reload(app);
    await home();
    await wait(2000);
    noQuiz();
    expect(app.server.callsTo(DONE)).toHaveLength(2);
  });

  it('sees nothing about the quiz when none is due', async () => {
    const app = setupTestApp();
    await app.openAsFather();
    expect(await screen.findByText(/Words mastered/)).toBeInTheDocument();
    expect(screen.queryByText(/English quiz/)).not.toBeInTheDocument();
  });

  it('a wrong turn at the PinPad leaves her in the quiz', async () => {
    const app = setupTestApp(dailyDue);
    app.open();
    await quiz();
    await play(app, 2);
    await app.tap('Dad');
    await app.tapIn('Dad mode', 'Close');
    expect(litBulbs()).toBe(2);
    expect(signText()).toMatch(/^Pick /);
  });
});

describe('goal celebration', () => {
  const goal = { name: 'Lego', cost: 4 };
  const celebration = () => screen.findByRole('dialog', { name: 'Goal reached!' });

  it('comes before the quiz when a save reaches the goal', async () => {
    const app = setupTestApp((s) => {
      s.goal = goal;
      s.spent = -2;
    });
    app.open();
    await saveEnglish(app);
    await app.saved('Saved! ⭐ +2');
    await celebration();
    noQuiz();
    await app.tapIn('Goal reached!', /continue/i);
    await asksAtOnce();
    expect(bulbCount()).toBe(3);
  });

  it('does not come any more once Dad has given the present', async () => {
    const app = setupTestApp((s) => {
      s.goal = { name: 'Lego', cost: 2 };
    });
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ clientId: 'c-1', activityTypeId: 'at-english', date: '2026-12-10', balanceBefore: 0, title: '📚 English' }),
    );
    await app.openAsFather();
    await screen.findByText(/Not saved yet: /);
    await app.user.click(screen.getAllByRole('button', { name: 'Try again 🔄' })[0]!);
    await app.saved('Saved! ⭐ +2');
    await screen.findByText('Lego: 2 of 2 ⭐');
    await wait(1300);
    await app.follow(/^goal/i);
    await app.tap(/present given/i);
    const confirm = await screen.findByRole('dialog');
    await app.user.click(within(confirm).getByRole('button', { name: /present given|yes|given/i }));
    await waitFor(() => expect(app.server.goal).toBeNull());
    await wait(100);
    await app.tap('Done');
    await quiz();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it.each([
    ['was already reached', -4],
    ['is still out of reach', 0],
  ])('does not come when the goal %s', async (_, spent) => {
    const app = setupTestApp((s) => {
      s.goal = goal;
      s.spent = spent;
    });
    app.open();
    await saveEnglish(app);
    await app.saved('Saved! ⭐ +2');
    await asksAtOnce();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

it('a broken quiz leads home, and saving still works', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  crash.now = true;
  const app = setupTestApp(dailyDue);
  app.open();
  await home();
  await saveEnglish(app);
  await app.saved('Saved! ⭐ +2');
  await wait(2000);
  await home();
  noQuiz();
  expect(app.server.callsTo(DONE)).toHaveLength(0);
  expect(localStorage.getItem(DAILY_QUIZ_KEY)).toBeNull();
});

it('works without localStorage for as long as the app is open', async () => {
  const app = setupTestApp(dailyDue);
  for (const method of ['getItem', 'setItem', 'removeItem'] as const) {
    vi.spyOn(Storage.prototype, method).mockImplementation(() => {
      throw new Error('blocked');
    });
  }
  app.server.script[DONE] = [offline()];
  app.open();
  await quiz();
  await play(app, 10);
  await app.tap(/continue/i);
  await home();
  await saveEnglish(app);
  await asksAtOnce();
  expect(bulbCount()).toBe(3);
});

describe('her own lesson', () => {
  const english = () => within(screen.getByRole('navigation', { name: 'Games' })).getByRole('button', { name: 'English' });
  async function startLesson(app: App) {
    await home();
    await app.user.click(english());
  }

  it('starts at once from the English button, has 10 bulbs, and gives nothing', async () => {
    const app = setupTestApp();
    app.open();
    await home();
    const recent = screen.getByRole('region', { name: 'Recent activities' }).textContent;
    const points = screen.getByTestId('goal-sign').textContent;
    await startLesson(app);
    await asksAtOnce();
    expect(prepareToSpeak).toHaveBeenCalled();
    expect(bulbCount()).toBe(10);
    await answer(10);
    expect(signText()).toBe('Great job!');
    await app.tap(/continue/i);
    await home();
    await wait(2000);
    noQuiz();
    expect(screen.getByRole('region', { name: 'Recent activities' }).textContent).toBe(recent);
    expect(screen.getByTestId('goal-sign').textContent).toBe(points);
    expect(app.server.callsTo(SAVE)).toHaveLength(0);
    expect(app.server.callsTo(DONE)).toHaveLength(0);
    // Each answer went at once, with the time she gave it.
    expect(app.server.callsTo('POST /api/quiz/answers')).toHaveLength(10);
    expect(app.server.callsTo('POST /api/quiz/answers').every((c) => typeof (c.body as { at: unknown }).at === 'number')).toBe(true);
  });

  it('can be started again and again', async () => {
    const app = setupTestApp();
    app.open();
    for (let i = 0; i < 2; i++) {
      await startLesson(app);
      await asksAtOnce();
      await answer(10);
      await app.tap(/continue/i);
    }
    await home();
  });

  it('is still there, with its bulbs and Start, after the app was closed', async () => {
    const app = setupTestApp();
    app.open();
    await startLesson(app);
    await asksAtOnce();
    await answer(4);
    reload(app);
    await quiz();
    expect([litBulbs(), bulbCount()]).toEqual([4, 10]);
    await play(app, 6);
    await app.tap(/continue/i);
    await home();
    reload(app);
    await home();
    await wait(2000);
    noQuiz();
  });

  it('keeps its bulbs when a second tap on English comes', async () => {
    const app = setupTestApp();
    app.open();
    await home();
    const button = english();
    await app.user.click(button);
    await app.user.click(button).catch(() => {});
    await asksAtOnce();
    await answer(3);
    reload(app);
    await quiz();
    expect(litBulbs()).toBe(3);
  });

  it('waits behind the daily quiz of a new day, then comes back with its bulbs', async () => {
    const app = setupTestApp();
    vi.setSystemTime(new Date(2026, 11, 11, 23, 59, 30));
    app.open();
    await startLesson(app);
    await asksAtOnce();
    await answer(2);
    app.server.needsDailyQuiz = true;
    await wait(30_000);
    await waitFor(() => expect(bulbCount()).toBe(10));
    await waitFor(() => expect(litBulbs()).toBe(0));
    await play(app, 10);
    await app.tap(/continue/i);
    await quiz();
    expect([litBulbs(), bulbCount()]).toEqual([2, 10]);
  });

  it('is followed by a bonus round when a save goes through during it', async () => {
    const app = setupTestApp();
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ clientId: 'c-1', activityTypeId: 'at-english', date: '2026-12-10', balanceBefore: 0, title: '📚 English' }),
    );
    app.open();
    await startLesson(app);
    await asksAtOnce();
    await app.user.click(within(app.toast()).getByRole('button', { name: 'Try again 🔄' }));
    await app.saved('Saved! ⭐ +2');
    expect(bulbCount()).toBe(10);
    await answer(10);
    await app.tap(/continue/i);
    await asksAtOnce();
    expect(bulbCount()).toBe(3);
  });

  it('ends when Dad skips it', async () => {
    const app = setupTestApp();
    app.open();
    await startLesson(app);
    await asksAtOnce();
    await answer(1);
    await app.tap('Dad');
    await app.typePin('1234');
    await app.tap('Skip quiz');
    await app.tap('Done');
    await home();
    reload(app);
    await home();
    await wait(2000);
    noQuiz();
  });

  it('is tried again with the next tap after it could not load', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const app = setupTestApp();
    app.open();
    crash.now = true;
    await startLesson(app);
    await home();
    await wait(3000);
    noQuiz();
    crash.now = false;
    await app.user.click(english());
    await asksAtOnce();
  });
});
