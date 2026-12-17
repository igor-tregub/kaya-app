import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { encodePaint, PAINT_PIXELS } from '../../../shared/paint';
import { EMPTY_TREE, type HangingItem, isInsideTree, type Tree } from '../../../shared/tree';
import { sceneArt } from '../../art/manifest';
import { path, setupTestApp, tearDownTestApp } from '../father/testApp';
import { errorAnswer, offline, type TestServer } from '../father/testServer';
import { stubNoCanvas } from './canvasStub';
import { middleOf } from './TreeCanvas';
import { toScreen, treeFit } from './treeFit';

beforeEach(() => void stubNoCanvas());
afterEach(tearDownTestApp);

const PUT = 'PUT /api/tree';
const bell = (uid: string, x = 0.5, y = 0.5, size: 'small' | 'large' = 'large'): HangingItem => ({ uid, kind: 'ornament', ornament: 'bell', size, x, y });
const treeWith = (...hanging: HangingItem[]): Tree => ({ ...EMPTY_TREE, hanging });
const thirty = treeWith(...Array.from({ length: 30 }, (_, i) => bell(`u${i}`, 0.3 + (i % 6) * 0.08, 0.72 - Math.floor(i / 6) * 0.01)));
const red = encodePaint([new Uint8Array(PAINT_PIXELS).fill(1), new Uint8Array(PAINT_PIXELS).fill(11)]);
const stripes: HangingItem = { uid: 'b', kind: 'bubble', pattern: 'stripes', paint: red, size: 'small', x: 0.5, y: 0.5 };

async function open(tree: Tree = EMPTY_TREE, prepare: (server: TestServer) => void = () => {}) {
  const app = setupTestApp((server) => {
    server.tree = tree;
    prepare(server);
  });
  app.open('/game/tree');
  await screen.findByRole('region', { name: 'Ornament box' });
  // Its effects run just after it appears; a press before them would be dropped.
  await act(async () => {});

  const fit = () => treeFit({ width: window.innerWidth, height: window.innerHeight }, sceneArt.winter);
  const canvas = () => screen.getByTestId('tree-canvas');
  const send = (target: Element, type: string, x: number, y: number, more: PointerEventInit = {}) =>
    fireEvent(target, new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1, isPrimary: true, pointerType: 'mouse', ...more }));
  /** Screen point where a mouse holds a large ornament that is to hang at this place of the tree. */
  const over = (x: number, y: number, item: Pick<HangingItem, 'kind' | 'size'> = { kind: 'ornament', size: 'large' }) => {
    const hook = toScreen(fit(), { x, y });
    return [hook.x, hook.y + middleOf(item) * fit().unit] as const;
  };
  return {
    ...app,
    send,
    over,
    canvas,
    tab: (name: string | RegExp) => app.user.click(screen.getByRole('tab', { name })),
    tile: (name: string) => screen.getByRole('button', { name }),
    choose: (group: string, name: string) => app.user.click(within(screen.getByRole('radiogroup', { name: group })).getByRole('radio', { name })),
    /** Names of what hangs on the tree, oldest first. */
    hanging: () => within(screen.getByRole('group', { name: 'On the tree' })).queryAllByRole('button').map((b) => b.getAttribute('aria-label')),
    places: () =>
      [...canvas().querySelectorAll('[data-uid]')].map((g) => {
        const [, x, y] = /translate\((\S+) (\S+)\)/.exec(g.getAttribute('transform')!)!;
        return { uid: g.getAttribute('data-uid'), x: Number(x) / 1000, y: Number(y) / 1200 };
      }),
    drag(from: Element, start: readonly [number, number], end: readonly [number, number], last = 'pointerup') {
      send(from, 'pointerdown', ...start);
      send(from, 'pointermove', start[0] + 20, start[1]);
      send(from, 'pointermove', ...end);
      send(from, last, ...end);
    },
    tapTree(x: number, y: number) {
      send(canvas(), 'pointerdown', x, y);
      send(canvas(), 'pointerup', x, y);
    },
    save: () => screen.getByRole('button', { name: 'Save' }),
    flown: () => act(() => vi.advanceTimersByTimeAsync(400)),
  };
}
const art = (what: string) => [...document.querySelectorAll(`[data-testid="tree-canvas"] image[href*="/${what}/"]`)].map((i) => i.getAttribute('href')!.split('/').pop()!.replace('.svg', ''));

describe('ornaments', () => {
  it('hangs one where it is dropped, with a sparkle', async () => {
    const app = await open();
    await app.tab('Ornaments');
    app.drag(app.tile('pizza'), [900, 300], app.over(0.5, 0.5));
    expect(app.hanging()).toEqual(['large pizza']);
    expect(app.places()[0]!.x).toBeCloseTo(0.5);
    expect(app.places()[0]!.y).toBeCloseTo(0.5);
    expect(screen.getByTestId('sparkle')).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(800));
    expect(screen.queryByTestId('sparkle')).not.toBeInTheDocument();
  });

  it.each(['pointerup outside the tree', 'pointercancel over it'])('adds nothing on %s', async (how) => {
    const app = await open();
    await app.tab('Ornaments');
    if (how.startsWith('pointerup')) app.drag(app.tile('pizza'), [900, 300], app.over(0.02, 0.1));
    else app.drag(app.tile('pizza'), [900, 300], app.over(0.5, 0.5), 'pointercancel');
    expect(screen.getByTestId('dragged')).toBeInTheDocument();
    await app.flown();
    expect(screen.queryByTestId('dragged')).not.toBeInTheDocument();
    expect(app.hanging()).toEqual([]);
    expect(app.save()).toBeDisabled();
  });

  it('a second finger changes nothing', async () => {
    const app = await open();
    await app.tab('Ornaments');
    const tile = app.tile('pizza');
    const second = { pointerId: 2, isPrimary: false };
    app.send(tile, 'pointerdown', 900, 300);
    app.send(tile, 'pointermove', 800, 300);
    app.send(app.tile('angel'), 'pointerdown', 900, 400, second);
    app.send(app.tile('angel'), 'pointermove', ...app.over(0.4, 0.6), second);
    app.send(app.tile('angel'), 'pointerup', ...app.over(0.4, 0.6), second);
    expect(screen.getByTestId('dragged')).toBeInTheDocument();
    expect(app.hanging()).toEqual([]);
    app.send(tile, 'pointerup', ...app.over(0.5, 0.5));
    expect(app.hanging()).toEqual(['large pizza']);
  });

  it('on touch hangs where she sees it: above the finger', async () => {
    const app = await open();
    await app.tab('Ornaments');
    const [x, y] = app.over(0.5, 0.5);
    const tile = app.tile('pizza');
    for (const [type, at] of [['pointerdown', [900, 300]], ['pointermove', [x, y]], ['pointerup', [x, y]]] as const) {
      app.send(tile, type, at[0], at[1], { pointerType: 'touch' });
    }
    expect(app.places()[0]!.y).toBeLessThan(0.46);
  });

  it('a tap or Enter hangs one on a free place, in the chosen size', async () => {
    const app = await open();
    await app.tab('Ornaments');
    await app.user.click(app.tile('hot dog'));
    expect(app.hanging()).toEqual(['large hot dog']);
    await app.user.click(screen.getByRole('radio', { name: /Small/ }));
    app.tile('angel').focus();
    await app.user.keyboard('{Enter}');
    expect(app.hanging()).toEqual(['large hot dog', 'small angel']);
    const [a, b] = app.places();
    for (const { x, y } of [a!, b!]) expect(isInsideTree(x, y)).toBe(true);
    expect([a!.x, a!.y]).not.toEqual([b!.x, b!.y]);
  });
});

describe('a full tree', () => {
  it('takes nothing more until something is taken off', async () => {
    const app = await open(thirty);
    expect(screen.getByRole('tab', { name: 'Bubbles, full' })).toHaveTextContent('Full');
    await app.user.click(app.tile('stars'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await app.tab(/Ornaments/);
    await app.user.click(app.tile('pizza'));
    app.drag(app.tile('pizza'), [900, 300], app.over(0.5, 0.4));
    expect(app.hanging()).toHaveLength(30);
    expect(screen.getByText('The tree is full! Take something off first.')).toBeInTheDocument();

    app.tapTree(...app.over(0.3, 0.72));
    await app.tap('Remove');
    expect(app.hanging()).toHaveLength(29);
    await app.user.click(app.tile('pizza'));
    expect(app.hanging()).toHaveLength(30);
  });

  it('things on it can still be moved', async () => {
    const app = await open(thirty);
    app.drag(app.canvas(), app.over(0.3, 0.72), app.over(0.5, 0.3));
    expect(app.places().at(-1)).toMatchObject({ uid: 'u0' });
    expect(app.places().at(-1)!.y).toBeCloseTo(0.3);
  });
});

describe('things on the tree', () => {
  it('a tap picks the nearer of two small ones', async () => {
    const unit = treeFit({ width: window.innerWidth, height: window.innerHeight }, sceneArt.winter).unit;
    const apart = 20 / unit / 1000;
    const app = await open(treeWith({ ...bell('left', 0.5, 0.5, 'small') }, { ...stripes, uid: 'right', kind: 'ornament', ornament: 'angel', x: 0.5 + apart } as HangingItem));
    const small = { kind: 'ornament', size: 'small' } as const;
    const [x, y] = app.over(0.5, 0.5, small);
    app.tapTree(x + 8, y);
    expect(screen.getByRole('group', { name: 'small bell' })).toBeInTheDocument();
    app.tapTree(x + 12, y);
    expect(screen.getByRole('group', { name: 'small angel' })).toBeInTheDocument();
    // Reach: 30 px, but not more.
    app.tapTree(x - 29, y);
    expect(screen.getByRole('group', { name: 'small bell' })).toBeInTheDocument();
    app.tapTree(x - 60, y);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument());
  });

  it('moving keeps the item; moving it outside puts it back', async () => {
    const app = await open(treeWith(bell('a')));
    app.drag(app.canvas(), app.over(0.5, 0.5), app.over(0.4, 0.6));
    expect(app.places()).toHaveLength(1);
    expect(app.places()[0]!.uid).toBe('a');
    expect(app.places()[0]!.x).toBeCloseTo(0.4);
    app.drag(app.canvas(), app.over(0.4, 0.6), app.over(0.02, 0.1));
    await app.flown();
    expect(app.places()[0]!.x).toBeCloseTo(0.4);
    expect(app.places()[0]!.y).toBeCloseTo(0.6);
  });

  it('can be made smaller and bigger, keeping the painting, and removed, also from a keyboard', async () => {
    const app = await open(treeWith({ ...stripes, size: 'large' }));
    expect(app.hanging()).toEqual(['large stripes bubble, white and red']);
    fireEvent.keyDown(screen.getByRole('button', { name: /stripes bubble/ }), { key: 'Enter' });
    expect(screen.getByRole('button', { name: 'Paint' })).toHaveFocus();
    await app.tap('Smaller');
    expect(app.hanging()).toEqual(['small stripes bubble, white and red']);
    fireEvent.keyDown(screen.getByRole('button', { name: /stripes bubble/ }), { key: 'Enter' });
    await app.tap('Bigger');
    expect(app.save()).toBeDisabled();
    fireEvent.keyDown(screen.getByRole('button', { name: /stripes bubble/ }), { key: 'Enter' });
    await app.tap('Remove');
    expect(app.hanging()).toEqual([]);
  });

  it('keep their places when the iPad is turned', async () => {
    const app = await open(treeWith(bell('a', 0.4, 0.6)));
    const before = app.places();
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(820);
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(1180);
    act(() => void window.dispatchEvent(new Event('resize')));
    expect(app.places()).toEqual(before);
    app.tapTree(...app.over(0.4, 0.6));
    expect(screen.getByRole('group', { name: 'large bell' })).toBeInTheDocument();
  });
});

describe('star, tinsel and lights', () => {
  it('a star is put on, replaced and taken off', async () => {
    const app = await open();
    await app.tab('Star');
    await app.choose('Star', 'comet star');
    expect(art('stars')).toEqual(['comet-star']);
    await app.choose('Star', 'sun face');
    expect(art('stars')).toEqual(['sun-face']);
    await app.choose('Star', 'no star');
    expect(art('stars')).toEqual([]);
    expect(app.save()).toBeDisabled();
  });

  it.each([['Tinsel', 'tinsel', 'gold', 'no tinsel'], ['Lights', 'garland', 'warm white', 'no lights']])('%s go to the chosen row only', async (tab, group, name, nothing) => {
    const app = await open();
    const id = `${group}-${name.replace(' ', '-')}`;
    await app.tab(tab);
    await app.choose(tab, name);
    await app.user.click(screen.getByRole('radio', { name: 'Middle' }));
    expect(within(screen.getByRole('radiogroup', { name: tab })).getByRole('radio', { name: nothing })).toBeChecked();
    await app.choose(tab, 'red');
    expect(art(group)).toEqual([`${id}-row1`, `${group}-red-row2`]);
    await app.choose(tab, nothing);
    expect(art(group)).toEqual([`${id}-row1`]);
  });

  it('"nothing" is a picture of the bare tree', async () => {
    const app = await open();
    for (const tab of ['Star', 'Tinsel', 'Lights']) {
      await app.tab(tab);
      const nothing = within(screen.getByRole('radiogroup', { name: tab })).getAllByRole('radio')[0]!;
      expect(nothing.querySelector('image')).toHaveAttribute('href', expect.stringContaining('/tree/tree.svg'));
    }
  });
});

describe('bubbles', () => {
  it('a pattern opens the painting pop-up; Done hangs the bubble', async () => {
    const app = await open();
    await app.user.click(screen.getByRole('radio', { name: /Small/ }));
    await app.user.click(app.tile('stripes'));
    const studio = await app.dialog('Paint your bubble!');
    await app.user.click(within(studio).getByRole('radio', { name: 'blue' }));
    await app.user.click(within(studio).getByRole('button', { name: 'Fill the stripes' }));
    await app.user.click(within(studio).getByRole('button', { name: 'Done' }));
    expect(app.hanging()).toEqual(['small stripes bubble, blue and white']);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('Done without painting hangs a white one; ✕ hangs none', async () => {
    const app = await open();
    await app.user.click(app.tile('dots'));
    await app.tap('Close');
    expect(app.hanging()).toEqual([]);
    await app.user.click(app.tile('dots'));
    await app.tap('Done');
    expect(app.hanging()).toEqual(['large dots bubble, white']);
  });

  it('a hanging bubble is painted again where it hangs', async () => {
    const app = await open(treeWith(stripes, bell('a', 0.3, 0.7)));
    app.tapTree(...app.over(0.5, 0.5, stripes));
    await app.tap('Paint');
    const studio = await app.dialog('Paint your bubble!');
    await app.user.click(within(studio).getByRole('radio', { name: 'green' }));
    await app.user.click(within(studio).getByRole('button', { name: 'Fill the ball' }));
    await app.user.click(within(studio).getByRole('button', { name: 'Done' }));
    expect(app.hanging()).toEqual(['small stripes bubble, white and green', 'large bell']);
    expect(app.places()[0]).toEqual({ uid: 'b', x: 0.5, y: 0.5 });
  });
});

describe('saving', () => {
  it('sends the tree once, shows it at home, then comes the bonus quiz', async () => {
    const app = await open(EMPTY_TREE, (server) => (server.script[PUT] = ['hold']));
    expect(app.save()).toBeDisabled();
    await app.tab('Star');
    await app.choose('Star', 'red star');
    fireEvent.click(app.save());
    fireEvent.click(app.save());
    await waitFor(() => expect(app.server.callsTo(PUT)).toHaveLength(1));
    expect(screen.getByRole('main')).toHaveAttribute('inert');
    act(() => app.server.release());
    await waitFor(() => expect(path()).toBe('/'));
    expect(app.server.callsTo(PUT).map((c) => c.body)).toEqual([{ ...EMPTY_TREE, star: 'red-star' }]);
    expect(document.querySelector('image[href$="/red-star.svg"]')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Saved! 🎄');
    expect(localStorage.getItem('kaya.treeDraft')).toBeNull();
    expect(JSON.parse(localStorage.getItem('kaya.bonusQuiz')!)).toMatchObject({ lit: 0 });
  });

  it('without internet she stays in the game, and "Try again" sends what is there then', async () => {
    const app = await open(EMPTY_TREE, (server) => (server.script[PUT] = [offline()]));
    await app.tab('Ornaments');
    await app.user.click(app.tile('bell'));
    await app.user.click(app.save());
    await waitFor(() => expect(app.toast()).toHaveTextContent('No internet.'));
    expect(path()).toBe('/game/tree');
    expect(localStorage.getItem('kaya.bonusQuiz')).toBeNull();
    await app.user.click(app.tile('angel'));
    expect(app.hanging()).toEqual(['large bell', 'large angel']);
    await app.tap(/Try again/);
    await waitFor(() => expect(path()).toBe('/'));
    expect(app.server.tree.hanging).toHaveLength(2);
    expect(JSON.parse(localStorage.getItem('kaya.bonusQuiz')!)).toMatchObject({ again: false });
  });

  it('a refused tree is not lost either', async () => {
    const app = await open(EMPTY_TREE, (server) => (server.script[PUT] = [errorAnswer(400, 'unknown_item')]));
    await app.tab('Ornaments');
    await app.user.click(app.tile('bell'));
    await app.user.click(app.save());
    await waitFor(() => expect(app.toast()).toHaveTextContent('Something went wrong.'));
    expect(app.hanging()).toEqual(['large bell']);
  });

  it('an item this version does not know does not get in the way', async () => {
    const app = await open(treeWith({ ...bell('x'), ornament: 'robot' } as never, bell('a', 0.4, 0.6)));
    expect(app.hanging()).toEqual(['large bell']);
    expect(app.save()).toBeDisabled();
    await app.tab('Star');
    await app.choose('Star', 'gold star');
    await app.user.click(app.save());
    await waitFor(() => expect(path()).toBe('/'));
    expect(app.server.tree.hanging.map((i) => i.uid)).toEqual(['a']);
  });
});

describe('leaving', () => {
  const addBell = async (app: Awaited<ReturnType<typeof open>>) => {
    await app.tab('Ornaments');
    await app.user.click(app.tile('bell'));
  };

  it('goes home at once when nothing has changed', async () => {
    const app = await open();
    await app.tap('Home');
    expect(path()).toBe('/');
  });

  it('asks about changes: ✕ stays, Save saves', async () => {
    const app = await open();
    await addBell(app);
    await app.tap('Home');
    await app.tapIn('Keep your changes?', 'Close');
    expect(path()).toBe('/game/tree');
    await app.tap('Home');
    await app.tapIn('Keep your changes?', 'Save');
    await waitFor(() => expect(path()).toBe('/'));
    expect(app.server.tree.hanging).toHaveLength(1);
  });

  it('"Don\'t save" throws them away for good, also after Clear', async () => {
    const app = await open(treeWith(bell('a')));
    await app.tap('Clear');
    await app.tapIn('Take everything off the tree?', 'No');
    expect(app.hanging()).toHaveLength(1);
    await app.tap('Clear');
    await app.tapIn('Take everything off the tree?', 'Yes, clear it');
    expect(app.hanging()).toEqual([]);
    await app.tap('Home');
    await app.tapIn('Keep your changes?', "Don't save");
    expect(path()).toBe('/');
    expect(app.server.callsTo(PUT)).toEqual([]);
    await app.tap('Decorate the tree');
    await act(() => vi.advanceTimersByTimeAsync(700));
    await screen.findByRole('region', { name: 'Ornament box' });
    expect(app.hanging()).toEqual(['large bell']);
  });

  it('unsaved work is there again after the app was closed, unless the saved tree is another one', async () => {
    const draft = JSON.stringify({ base: EMPTY_TREE, sent: [], tree: treeWith(bell('draft')) });
    const first = setupTestApp();
    localStorage.setItem('kaya.treeDraft', draft);
    first.open('/game/tree');
    expect(await screen.findByRole('button', { name: 'large bell' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    tearDownTestApp();

    const second = setupTestApp((server) => (server.tree = { ...EMPTY_TREE, star: 'gold-star' }));
    localStorage.setItem('kaya.treeDraft', draft);
    second.open('/game/tree');
    await screen.findByRole('region', { name: 'Ornament box' });
    expect(screen.queryByRole('button', { name: 'large bell' })).not.toBeInTheDocument();
  });
});

describe('a save whose answer is lost', () => {
  const lost = (app: Awaited<ReturnType<typeof open>>) => waitFor(() => expect(app.toast()).toHaveTextContent('No internet.'));

  it('what she adds afterwards survives closing the app', async () => {
    const app = await open(EMPTY_TREE, (server) => (server.script[PUT] = ['lost answer']));
    await app.tab('Ornaments');
    await app.user.click(app.tile('bell'));
    await app.user.click(app.save());
    await lost(app);
    await app.user.click(app.tile('angel'));
    const stored = app.server.tree;
    const draft = localStorage.getItem('kaya.treeDraft')!;
    expect(stored.hanging).toHaveLength(1);
    tearDownTestApp();

    const again = setupTestApp((server) => (server.tree = stored));
    localStorage.setItem('kaya.treeDraft', draft);
    again.open('/game/tree');
    expect(await screen.findByRole('button', { name: 'large angel' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'large bell' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  it('"Don\'t save" brings the old tree back on the server', async () => {
    const before = treeWith(bell('a'));
    const app = await open(before, (server) => (server.script[PUT] = ['lost answer']));
    await app.tab('Star');
    await app.choose('Star', 'red star');
    await app.user.click(app.save());
    await lost(app);
    expect(app.server.tree.star).toBe('red-star');
    await app.tap('Home');
    await app.tapIn('Keep your changes?', "Don't save");
    await waitFor(() => expect(app.server.tree).toEqual(before));
    await waitFor(() => expect(localStorage.getItem('kaya.treeRestore')).toBeNull());
    expect(document.querySelector('image[href$="/red-star.svg"]')).not.toBeInTheDocument();
    expect(localStorage.getItem('kaya.bonusQuiz')).toBeNull();
  });

  it('brings it back later when there is no internet at that moment', async () => {
    const app = await open(EMPTY_TREE, (server) => (server.script[PUT] = ['lost answer', offline()]));
    await app.tab('Star');
    await app.choose('Star', 'red star');
    await app.user.click(app.save());
    await lost(app);
    await app.tap('Home');
    await app.tapIn('Keep your changes?', "Don't save");
    await waitFor(() => expect(app.server.callsTo(PUT)).toHaveLength(2));
    expect(app.server.tree.star).toBe('red-star');
    act(() => void window.dispatchEvent(new Event('online')));
    await waitFor(() => expect(app.server.tree).toEqual(EMPTY_TREE));
  });

  it('a save that never arrived needs nothing sent back', async () => {
    const app = await open(EMPTY_TREE, (server) => (server.script[PUT] = [offline()]));
    await app.tab('Star');
    await app.choose('Star', 'red star');
    await app.user.click(app.save());
    await lost(app);
    await app.tap('Home');
    await app.tapIn('Keep your changes?', "Don't save");
    await waitFor(() => expect(localStorage.getItem('kaya.treeRestore')).toBeNull());
    expect(app.server.callsTo(PUT)).toHaveLength(1);
  });
});

describe('a tree that was saved on another device meanwhile', () => {
  const a = bell('a', 0.4, 0.6);
  const phone: HangingItem = { ...bell('phone', 0.6, 0.6), ornament: 'pizza' } as HangingItem;
  const begin = async (script: TestServer['script'] = {}) => {
    const app = await open(treeWith(a), (server) => Object.assign(server.script, script));
    await app.tab('Star');
    await app.choose('Star', 'red star');
    app.server.tree = treeWith(a, phone);
    return app;
  };

  it('is not overwritten: both are kept', async () => {
    const app = await begin();
    await app.user.click(app.save());
    await waitFor(() => expect(path()).toBe('/'));
    expect(app.server.callsTo(PUT).map((c) => c.body)).toEqual([{ ...treeWith(a, phone), star: 'red-star' }]);
  });

  it('a lost answer does not count as another device', async () => {
    const app = await open(treeWith(a), (server) => (server.script[PUT] = ['lost answer']));
    await app.tab('Ornaments');
    await app.user.click(app.tile('pizza'));
    await app.user.click(app.save());
    await waitFor(() => expect(app.toast()).toHaveTextContent('No internet.'));
    expect(app.server.tree.hanging).toHaveLength(2);
    // Taken off again before she tries once more: it must not come back from the server.
    fireEvent.keyDown(screen.getByRole('button', { name: 'large pizza' }), { key: 'Enter' });
    await app.tap('Remove');
    await app.tab('Star');
    await app.choose('Star', 'red star');
    await app.tap(/Try again/);
    await waitFor(() => expect(path()).toBe('/'));
    expect(app.server.tree).toEqual({ ...treeWith(a), star: 'red-star' });
  });

  it('"Don\'t save" after a failed save leaves the other device\'s tree', async () => {
    const app = await begin({ [PUT]: ['lost answer'] });
    await app.user.click(app.save());
    await waitFor(() => expect(app.toast()).toHaveTextContent('No internet.'));
    expect(app.hanging()).toEqual(['large bell', 'large pizza']);
    await app.tap('Home');
    await app.tapIn('Keep your changes?', "Don't save");
    await waitFor(() => expect(app.server.tree).toEqual(treeWith(a, phone)));
  });

  it('nothing is sent when it cannot be looked up', async () => {
    const app = await begin();
    app.server.script['GET /api/state'] = [offline()];
    await app.user.click(app.save());
    await waitFor(() => expect(app.toast()).toHaveTextContent('No internet.'));
    expect(app.server.callsTo(PUT)).toEqual([]);
    await app.tap(/Try again/);
    await waitFor(() => expect(path()).toBe('/'));
    expect(app.server.tree).toEqual({ ...treeWith(a, phone), star: 'red-star' });
  });
});

describe('the reminder of an activity that is not saved yet', () => {
  const pending = { clientId: 'c', activityTypeId: 'at-english', date: '2026-12-11', balanceBefore: 0, title: '📚 English' };
  async function openPending(script: TestServer['script'] = {}) {
    const app = setupTestApp((server) => Object.assign(server.script, script));
    localStorage.setItem('kaya.pendingSave', JSON.stringify(pending));
    app.open('/game/tree');
    await screen.findByRole('region', { name: 'Ornament box' });
    expect(app.toast()).toHaveTextContent('Not saved yet.');
    return app;
  }

  it('stays through hanging a bubble, saving the tree and going home', async () => {
    const app = await openPending();
    await app.user.click(screen.getByRole('button', { name: 'dots' }));
    await app.tap('Done');
    expect(app.toast()).toHaveTextContent('Not saved yet.');
    await app.user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(path()).toBe('/'));
    expect(app.toast()).toHaveTextContent('Not saved yet.');
  });

  it('comes back after a message of the game has taken its place', async () => {
    const app = await openPending({ [PUT]: [offline()] });
    await app.user.click(screen.getByRole('button', { name: 'dots' }));
    await app.tap('Done');
    await app.user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(app.toast()).toHaveTextContent('No internet.'));
    await app.tap('Home');
    await app.tapIn('Keep your changes?', "Don't save");
    await waitFor(() => expect(app.toast()).toHaveTextContent('Not saved yet.'));
  });
});
