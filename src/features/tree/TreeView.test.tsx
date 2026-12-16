import { fireEvent, render } from '@testing-library/react';
import { EMPTY_TREE, type HangingItem, type Tree } from '../../../shared/tree';
import { TreeView, type TreeViewProps } from './TreeView';

const bell: HangingItem = { uid: 'bell', kind: 'ornament', ornament: 'bell', size: 'large', x: 0.5, y: 0.5 };
const dots: HangingItem = { uid: 'dots', kind: 'bubble', pattern: 'dots', paint: null, size: 'small', x: 0.4, y: 0.6 };
const full: Tree = {
  star: 'gold-star',
  hanging: [dots, bell],
  tinsel: ['tinsel-gold', null, 'tinsel-red'],
  garland: [null, 'garland-blue', null],
};

function show(tree: Tree, props: Partial<TreeViewProps> = {}) {
  const { container } = render(<svg><TreeView tree={tree} {...props} /></svg>);
  return {
    container,
    /** Everything drawn, in order. */
    order: () =>
      [...container.querySelectorAll('image, [data-uid]')].flatMap((el) => {
        const name = el.getAttribute('data-uid') ?? el.getAttribute('href')!.split('/').pop()!.replace('.svg', '');
        return el.tagName === 'image' && el.closest('[data-uid]') ? [] : [name];
      }),
  };
}

it('draws tree, tinsel, lights, ornaments (oldest first), star', () => {
  expect(show(full).order()).toEqual([
    'tree', 'tinsel-gold-row1', 'tinsel-red-row3', 'garland-blue-row2', 'dots', 'bell', 'gold-star',
  ]);
});

it('shows only the tree when nothing hangs there', () => {
  expect(show(EMPTY_TREE).order()).toEqual(['tree']);
});

it('hangs everything by its hook', () => {
  const { container } = show(full);
  expect(container.querySelector('[data-uid="dots"]')).toHaveAttribute('transform', 'translate(400 720)');
});

it('leaves out what it does not know, and draws the rest', () => {
  const tree = {
    star: 'black-hole',
    hanging: [{ ...dots, pattern: 'tartan' }, { ...bell, ornament: 'shoe' }, { ...bell, uid: 'good' }],
    tinsel: ['tinsel-mud', 'tinsel-gold', null],
    garland: ['candles', null, null],
  } as unknown as Tree;
  const { container, order } = show(tree);
  expect(order()).toEqual(['tree', 'tinsel-gold-row2', 'dots', 'bell', 'good']);
  expect(container.querySelectorAll('[data-uid="dots"] *, [data-uid="bell"] *')).toHaveLength(2);
});

it('leaves out the item that is being dragged', () => {
  expect(show(full, { hiddenUid: 'bell' }).order()).not.toContain('bell');
});

it('shows nothing in the air before the tree has loaded', () => {
  const { container } = show(full);
  const hung = container.querySelector('[data-uid]')!.parentElement!;
  expect(hung.style.visibility).toBe('hidden');
  fireEvent.load(container.querySelector('image')!);
  expect(hung.style.visibility).toBe('');
});
