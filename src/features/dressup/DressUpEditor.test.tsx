import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { clothes } from '../../../shared/catalog';
import { type Character, STARTER_OUTFIT } from '../../../shared/character';
import { speak } from '../../lib/speech';
import { path, setupTestApp, tearDownTestApp } from '../father/testApp';
import { errorAnswer, offline, type TestServer } from '../father/testServer';
import { OUTBOX_KEY } from '../../outbox/outbox';
import { resetSignInRequired } from '../../lib/api';
import { cleanup } from '@testing-library/react';

vi.mock('../../lib/speech', () => ({ speak: vi.fn(), stopSpeaking: vi.fn(), prepareToSpeak: vi.fn() }));
afterEach(tearDownTestApp);

const PUT = 'PUT /api/character';
const NOTHING: Character = { hat: null, glasses: null, dress: null, shoes: null };

/** What is drawn on the doll of the game, or of the home screen. */
const worn = () =>
  [...screen.getByTestId('scene-doll').querySelectorAll('image[href*="/clothes/"]')].map((i) => i.getAttribute('href')!.replace('/art/clothes/', '').replace('.svg', ''));
const onDoll = (what: string) => screen.getByTestId('scene-doll').querySelector(`image[href$="/${what}.svg"]`)!;
const loadDoll = () => [...screen.getByTestId('scene-doll').querySelectorAll('image')].forEach((i) => fireEvent.load(i));

/** Memory is gone, only localStorage stays. */
function reopen(app: ReturnType<typeof setupTestApp>) {
  cleanup();
  resetSignInRequired();
  app.open();
}
/** Dad skips the bonus quiz, so that home is there. */
async function skipQuiz(app: ReturnType<typeof setupTestApp>) {
  if (!(await screen.findAllByTestId(/quiz-sign-text|scene-doll/)).some((e) => e.dataset.testid === 'quiz-sign-text')) return;
  await app.tap('Dad');
  await app.typePin('1234');
  await app.tap('Skip quiz');
  await app.tap('Done');
  await screen.findByRole('button', { name: 'Add activity' });
}

async function open(character: Character = STARTER_OUTFIT, prepare: (server: TestServer) => void = () => {}) {
  const app = setupTestApp((server) => {
    server.character = character;
    prepare(server);
  });
  app.open('/game/character');
  await screen.findByRole('region', { name: 'Wardrobe' });
  const choice = (name: string) => screen.getByRole('radio', { name });
  return {
    ...app,
    tab: (name: string) => app.user.click(screen.getByRole('tab', { name })),
    choice,
    wear: async (name: string) => {
      await app.user.click(choice(name));
      loadDoll();
    },
    save: () => screen.getByRole('button', { name: 'Save' }),
  };
}

describe('dressing', () => {
  it('starts in what she wears, marked in the wardrobe', async () => {
    const app = await open();
    expect(worn()).toEqual(['dress/winter-coat', 'shoes/fluffy-boots', 'hat/santa-hat']);
    for (const [tab, group, name] of [['Hats', 'Hats', 'santa hat'], ['Glasses', 'Glasses', 'no glasses'], ['Dresses', 'Dresses', 'winter coat'], ['Shoes', 'Shoes', 'fluffy boots']] as const) {
      await app.tab(tab);
      const radios = within(screen.getByRole('radiogroup', { name: group })).getAllByRole('radio');
      expect(radios).toHaveLength(13);
      expect(radios.filter((r) => r.getAttribute('aria-checked') === 'true').map((r) => r.getAttribute('aria-label'))).toEqual([name]);
    }
    expect(app.save()).toBeDisabled();
  });

  it('one tap puts a thing on, says its name, and sends nothing; another one replaces it; "no hat" takes it off', async () => {
    const app = await open();
    await app.wear('crown');
    expect(speak).toHaveBeenLastCalledWith('crown');
    expect(app.choice('crown')).toBeChecked();
    expect(worn()).toEqual(['dress/winter-coat', 'shoes/fluffy-boots', 'hat/crown']);
    await app.wear('beanie');
    expect(worn()).toEqual(['dress/winter-coat', 'shoes/fluffy-boots', 'hat/beanie']);
    await app.wear('no hat');
    expect(speak).toHaveBeenLastCalledWith('no hat');
    expect(worn()).toEqual(['dress/winter-coat', 'shoes/fluffy-boots']);
    await app.tab('Glasses');
    await app.wear('cat eye glasses');
    expect(worn()).toEqual(['dress/winter-coat', 'shoes/fluffy-boots', 'glasses/cat-eye']);
    expect(app.server.callsTo(PUT)).toEqual([]);
  });

  it('putting on sparkles, taking off and tapping the same again do not', async () => {
    const app = await open();
    await app.wear('santa hat');
    expect(screen.queryByTestId('sparkle')).not.toBeInTheDocument();
    await app.wear('crown');
    expect(screen.getByTestId('sparkle')).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(800));
    expect(screen.queryByTestId('sparkle')).not.toBeInTheDocument();
    await app.wear('no hat');
    expect(screen.queryByTestId('sparkle')).not.toBeInTheDocument();
  });

  it('after quick taps the old dress stays on until the last one has loaded', async () => {
    const app = await open();
    loadDoll();
    await app.tab('Dresses');
    for (const name of ['tutu', 'elf dress', 'party dress']) fireEvent.click(app.choice(name));
    expect(onDoll('winter-coat')).toBeVisible();
    expect(onDoll('party-dress')).not.toBeVisible();
    expect(worn()).not.toContain('dress/tutu');
    fireEvent.load(onDoll('party-dress'));
    expect(onDoll('party-dress')).toBeVisible();
    expect(worn()).toEqual(['dress/party-dress', 'shoes/fluffy-boots', 'hat/santa-hat']);
  });

  it('loads every dress for the doll when the dresses are opened, not only when one is tapped', async () => {
    const requested: string[] = [];
    vi.stubGlobal('Image', class { set src(value: string) { requested.push(value); } });
    const app = await open();
    expect(requested).toEqual([]);
    await app.tab('Dresses');
    expect(requested).toContain('/art/clothes/dress/princess-dress.svg');
    const ready = new Set([...requested, ...[...document.querySelectorAll('[role=radio] image')].map((i) => i.getAttribute('href'))]);
    for (const id of clothes.dress) expect(ready, id).toContain(`/art/clothes/dress/${id}.svg`);
  });

  it('works with the arrow keys', async () => {
    const app = await open();
    app.choice('santa hat').focus();
    await app.user.keyboard('{ArrowRight}');
    expect(app.choice('crown')).toBeChecked();
    expect(app.choice('crown')).toHaveFocus();
  });

  it('turning the iPad changes nothing', async () => {
    const app = await open();
    await app.wear('crown');
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(820);
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(1180);
    act(() => void window.dispatchEvent(new Event('resize')));
    expect(worn()).toEqual(['dress/winter-coat', 'shoes/fluffy-boots', 'hat/crown']);
    expect(app.save()).toBeEnabled();
  });
});

describe('saving', () => {
  it('goes home at once, shows it there, sends it once, then comes the bonus quiz', async () => {
    const app = await open(STARTER_OUTFIT, (server) => (server.script[PUT] = ['hold']));
    await app.wear('crown');
    const save = app.save();
    fireEvent.click(save);
    fireEvent.click(save);
    await waitFor(() => expect(path()).toBe('/'));
    expect(screen.getByRole('status')).toHaveTextContent('Saved! 👗');
    expect(JSON.parse(localStorage.getItem('kaya.bonusQuiz')!)).toMatchObject({ lit: 0 });
    expect(localStorage.getItem('kaya.characterDraft')).toBeNull();
    await waitFor(() => expect(app.server.callsTo(PUT)).toHaveLength(1));
    act(() => app.server.release());
    await waitFor(() => expect(localStorage.getItem(OUTBOX_KEY)).toBeNull());
    expect(app.server.callsTo(PUT).map((c) => c.body)).toEqual([{ ...STARTER_OUTFIT, hat: 'crown' }]);
    await skipQuiz(app);
    expect(worn()).toEqual(['dress/winter-coat', 'shoes/fluffy-boots', 'hat/crown']);
  });

  it('with nothing on, home shows nothing on', async () => {
    const app = await open({ ...NOTHING, hat: 'crown' });
    await app.wear('no hat');
    await app.user.click(app.save());
    await waitFor(() => expect(app.server.character).toEqual(NOTHING));
    await skipQuiz(app);
    expect(worn()).toEqual([]);
  });

  it('without internet it is saved all the same, and arrives when the internet is back', async () => {
    const app = await open(STARTER_OUTFIT, (server) => (server.script[PUT] = [offline(), offline()]));
    await app.wear('crown');
    await app.user.click(app.save());
    await waitFor(() => expect(path()).toBe('/'));
    expect(screen.getByRole('status')).toHaveTextContent('Saved! 👗');
    expect(screen.queryByText('No internet.')).not.toBeInTheDocument();
    expect(app.server.character.hat).toBe('santa-hat');
    // Closed and opened again, still without internet.
    reopen(app);
    await skipQuiz(app);
    await waitFor(() => expect(worn()).toContain('hat/crown'));
    await app.user.click(within(screen.getByRole('navigation', { name: 'Games' })).getByRole('button', { name: 'Dress up' }));
    await screen.findByRole('region', { name: 'Wardrobe' });
    expect(app.choice('crown')).toBeChecked();
    act(() => void window.dispatchEvent(new Event('online')));
    await waitFor(() => expect(app.server.character.hat).toBe('crown'));
    expect(app.server.callsTo(PUT).filter((c) => (c.body as Character).hat === 'crown')).toHaveLength(3);
  });

  it('sends only the newest of several saves without internet', async () => {
    const app = await open(STARTER_OUTFIT, (server) => (server.script[PUT] = [offline()]));
    for (const hat of ['crown', 'party hat']) {
      if (path() === '/') {
        await skipQuiz(app);
        await app.user.click(within(screen.getByRole('navigation', { name: 'Games' })).getByRole('button', { name: 'Dress up' }));
        await screen.findByRole('region', { name: 'Wardrobe' });
      }
      await app.wear(hat);
      await app.user.click(app.save());
      await waitFor(() => expect(path()).toBe('/'));
    }
    act(() => void window.dispatchEvent(new Event('online')));
    await waitFor(() => expect(localStorage.getItem(OUTBOX_KEY)).toBeNull());
    expect(app.server.character.hat).toBe('party-hat');
    expect(app.server.callsTo(PUT).slice(1).map((c) => (c.body as Character).hat)).toEqual(['party-hat']);
  });

  it('a server error keeps it for later; a refusal drops it, and home shows the saved one', async () => {
    const app = await open(STARTER_OUTFIT, (server) => (server.script[PUT] = [errorAnswer(503, 'unknown')]));
    await app.wear('crown');
    await app.user.click(app.save());
    await waitFor(() => expect(app.server.callsTo(PUT)).toHaveLength(1));
    expect(localStorage.getItem(OUTBOX_KEY)).not.toBeNull();
    act(() => void window.dispatchEvent(new Event('online')));
    await waitFor(() => expect(app.server.character.hat).toBe('crown'));

    app.server.script[PUT] = [errorAnswer(400, 'unknown_item')];
    await skipQuiz(app);
    await app.user.click(within(screen.getByRole('navigation', { name: 'Games' })).getByRole('button', { name: 'Dress up' }));
    await screen.findByRole('region', { name: 'Wardrobe' });
    await app.wear('party hat');
    await app.user.click(app.save());
    await waitFor(() => expect(localStorage.getItem(OUTBOX_KEY)).toBeNull());
    await skipQuiz(app);
    await waitFor(() => expect(worn()).toContain('hat/crown'));
  });

  it('waits while the login has expired, and arrives after signing in', async () => {
    const app = await open(STARTER_OUTFIT, (server) => (server.script[PUT] = [errorAnswer(401, 'unknown')]));
    await app.wear('crown');
    await app.user.click(app.save());
    expect(await screen.findByText(/Ask Dad to sign in/)).toBeInTheDocument();
    expect(localStorage.getItem(OUTBOX_KEY)).not.toBeNull();
    reopen(app);
    await waitFor(() => expect(app.server.character.hat).toBe('crown'));
  });

  it('a thing this version does not know is left out, and the rest can be saved', async () => {
    const app = await open({ ...STARTER_OUTFIT, hat: 'hat-of-tomorrow' as 'crown' });
    expect(app.choice('no hat')).toBeChecked();
    expect(app.save()).toBeDisabled();
    await app.tab('Shoes');
    await app.wear('sandals');
    await app.user.click(app.save());
    await waitFor(() => expect(app.server.character).toEqual({ ...STARTER_OUTFIT, hat: null, shoes: 'sandals' }));
  });
});

describe('leaving', () => {
  it('asks about changes only; "Don\'t save" keeps the old clothes', async () => {
    const app = await open();
    await app.wear('crown');
    await app.tap('Home');
    await app.tapIn('Keep your changes?', "Don't save");
    expect(path()).toBe('/');
    expect(worn()).toContain('hat/santa-hat');
    expect(app.server.callsTo(PUT)).toEqual([]);
  });

  it('goes home at once when nothing has changed', async () => {
    const app = await open();
    await app.tap('Home');
    expect(path()).toBe('/');
  });

  it('unsaved clothes are on again after the app was closed', async () => {
    const app = setupTestApp();
    localStorage.setItem('kaya.characterDraft', JSON.stringify({ base: STARTER_OUTFIT, sent: [], character: { ...STARTER_OUTFIT, hat: 'crown' } }));
    app.open('/game/character');
    await screen.findByRole('region', { name: 'Wardrobe' });
    expect(worn()).toContain('hat/crown');
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  it('a draft of the version before, with its list of sent ones, still opens', async () => {
    const app = setupTestApp((server) => (server.character = { ...STARTER_OUTFIT, hat: 'crown' }));
    localStorage.setItem(
      'kaya.characterDraft',
      JSON.stringify({ base: STARTER_OUTFIT, sent: [{ ...STARTER_OUTFIT, hat: 'crown' }], character: { ...STARTER_OUTFIT, hat: 'party-hat' } }),
    );
    localStorage.setItem('kaya.characterRestore', JSON.stringify({ character: STARTER_OUTFIT, sent: [], at: 1 }));
    app.open('/game/character');
    await screen.findByRole('region', { name: 'Wardrobe' });
    expect(worn()).toContain('hat/party-hat');
    expect(localStorage.getItem('kaya.characterRestore')).toBeNull();
  });
});
