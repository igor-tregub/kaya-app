import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { clothes } from '../../../shared/catalog';
import { type Character, STARTER_OUTFIT } from '../../../shared/character';
import { speak } from '../../lib/speech';
import { path, setupTestApp, tearDownTestApp } from '../father/testApp';
import { offline, type TestServer } from '../father/testServer';

vi.mock('../../lib/speech', () => ({ speak: vi.fn(), stopSpeaking: vi.fn(), prepareToSpeak: vi.fn() }));
afterEach(tearDownTestApp);

const PUT = 'PUT /api/character';
const NOTHING: Character = { hat: null, glasses: null, dress: null, shoes: null };

/** What is drawn on the doll of the game, or of the home screen. */
const worn = () =>
  [...screen.getByTestId('scene-doll').querySelectorAll('image[href*="/clothes/"]')].map((i) => i.getAttribute('href')!.replace('/art/clothes/', '').replace('.svg', ''));
const onDoll = (what: string) => screen.getByTestId('scene-doll').querySelector(`image[href$="/${what}.svg"]`)!;
const loadDoll = () => [...screen.getByTestId('scene-doll').querySelectorAll('image')].forEach((i) => fireEvent.load(i));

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
    noInternet: () => waitFor(() => expect(app.toast()).toHaveTextContent('No internet.')),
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
  it('sends everything she wears once, shows it at home, then comes the bonus quiz', async () => {
    const app = await open(STARTER_OUTFIT, (server) => (server.script[PUT] = ['hold']));
    await app.wear('crown');
    fireEvent.click(app.save());
    fireEvent.click(app.save());
    await waitFor(() => expect(app.server.callsTo(PUT)).toHaveLength(1));
    act(() => app.server.release());
    await waitFor(() => expect(path()).toBe('/'));
    expect(app.server.callsTo(PUT).map((c) => c.body)).toEqual([{ ...STARTER_OUTFIT, hat: 'crown' }]);
    expect(worn()).toEqual(['dress/winter-coat', 'shoes/fluffy-boots', 'hat/crown']);
    expect(screen.getByRole('status')).toHaveTextContent('Saved! 👗');
    expect(localStorage.getItem('kaya.characterDraft')).toBeNull();
    expect(JSON.parse(localStorage.getItem('kaya.bonusQuiz')!)).toMatchObject({ lit: 0 });
  });

  it('with nothing on, home shows nothing on', async () => {
    const app = await open({ ...NOTHING, hat: 'crown' });
    await app.wear('no hat');
    await app.user.click(app.save());
    await waitFor(() => expect(path()).toBe('/'));
    expect(app.server.character).toEqual(NOTHING);
    expect(worn()).toEqual([]);
  });

  it('without internet she stays dressed, and "Try again" saves', async () => {
    const app = await open(STARTER_OUTFIT, (server) => (server.script[PUT] = [offline()]));
    await app.wear('crown');
    await app.user.click(app.save());
    await app.noInternet();
    expect(path()).toBe('/game/character');
    expect(worn()).toContain('hat/crown');
    await app.tap(/Try again/);
    await waitFor(() => expect(path()).toBe('/'));
    expect(app.server.character.hat).toBe('crown');
  });

  it('a thing this version does not know is left out, and the rest can be saved', async () => {
    const app = await open({ ...STARTER_OUTFIT, hat: 'hat-of-tomorrow' as 'crown' });
    expect(app.choice('no hat')).toBeChecked();
    expect(app.save()).toBeDisabled();
    await app.tab('Shoes');
    await app.wear('sandals');
    await app.user.click(app.save());
    await waitFor(() => expect(path()).toBe('/'));
    expect(app.server.character).toEqual({ ...STARTER_OUTFIT, hat: null, shoes: 'sandals' });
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

  it('"Don\'t save" after a lost answer brings the old clothes back on the server', async () => {
    const app = await open(STARTER_OUTFIT, (server) => (server.script[PUT] = ['lost answer']));
    await app.wear('crown');
    await app.user.click(app.save());
    await app.noInternet();
    expect(app.server.character.hat).toBe('crown');
    await app.tap('Home');
    await app.tapIn('Keep your changes?', "Don't save");
    await waitFor(() => expect(app.server.character).toEqual(STARTER_OUTFIT));
    await waitFor(() => expect(localStorage.getItem('kaya.characterRestore')).toBeNull());
    expect(app.server.callsTo('PUT /api/tree')).toEqual([]);
  });

  it('the old clothes are still brought back when the tree is saved before a fresh state has come', async () => {
    const app = await open(STARTER_OUTFIT, (server) => (server.script[PUT] = ['lost answer']));
    await app.wear('crown');
    await app.user.click(app.save());
    await app.noInternet();
    app.server.script['GET /api/state'] = Array.from({ length: 20 }, offline);
    await app.tap('Home');
    await app.tapIn('Keep your changes?', "Don't save");
    await act(() => vi.advanceTimersByTimeAsync(5000));
    await app.tap('Tree');
    await screen.findByRole('region', { name: 'Ornament box' });
    await act(() => vi.advanceTimersByTimeAsync(5000));
    await app.tab('Star');
    await app.user.click(app.choice('red star'));
    // The tree game looks up the newest tree before it saves; the state after that is the one that takes long.
    const lookedUp = app.server.handle({ method: 'GET', path: '/api/state', body: undefined, token: null });
    app.server.script['GET /api/state'] = [lookedUp, 'hold'];
    await app.user.click(app.save());
    await waitFor(() => expect(app.server.tree.star).toBe('red-star'));
    await act(() => vi.advanceTimersByTimeAsync(500));
    act(() => app.server.release());
    await waitFor(() => expect(app.server.character).toEqual(STARTER_OUTFIT));
    expect(app.server.tree.star).toBe('red-star');
  });

  it('unsaved clothes are on again after the app was closed', async () => {
    const app = setupTestApp();
    localStorage.setItem('kaya.characterDraft', JSON.stringify({ base: STARTER_OUTFIT, sent: [], character: { ...STARTER_OUTFIT, hat: 'crown' } }));
    app.open('/game/character');
    await screen.findByRole('region', { name: 'Wardrobe' });
    expect(worn()).toContain('hat/crown');
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });
});
