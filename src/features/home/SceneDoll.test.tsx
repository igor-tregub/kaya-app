import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import type { Character } from '../../../shared/types';
import { SceneDoll } from './SceneDoll';

const naked: Character = { hat: null, glasses: null, dress: null, shoes: null };

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

function setup(character: Character) {
  const ui = (c: Character) => (
    <svg>
      <SceneDoll character={c} />
    </svg>
  );
  const view = render(ui(character));
  const image = (file: string) => view.container.querySelector(`image[href$="/${file}.svg"]`) as SVGImageElement | null;
  return {
    doll: view.getByTestId('scene-doll'),
    image,
    wear: (c: Character) => view.rerender(ui(c)),
    load: (file: string) => fireEvent.load(image(file)!),
    fail: (file: string) => fireEvent.error(image(file)!),
    clothes: () => [...view.container.querySelectorAll('image[href*="/clothes/"]')].map((i) => i.getAttribute('href')),
  };
}

it('renders the base and exactly the clothes she wears', () => {
  const { image, clothes } = setup({ ...naked, hat: 'santa-hat' });
  expect(image('base')).toBeInTheDocument();
  expect(clothes()).toEqual(['/art/clothes/hat/santa-hat.svg']);
});

it('renders nothing but the doll when she wears nothing: no starter outfit here', () => {
  expect(setup(naked).clothes()).toEqual([]);
});

it('layers dress, shoes, glasses, hat from back to front', () => {
  const { clothes } = setup({ hat: 'crown', glasses: 'heart', dress: 'party-dress', shoes: 'ballet-shoes' });
  expect(clothes()).toEqual([
    '/art/clothes/dress/party-dress.svg',
    '/art/clothes/shoes/ballet-shoes.svg',
    '/art/clothes/glasses/heart.svg',
    '/art/clothes/hat/crown.svg',
  ]);
});

it('ignores an item id that has no art', () => {
  const { clothes, load, doll } = setup({ ...naked, hat: 'no-such-hat' as 'crown' });
  expect(clothes()).toEqual([]);
  load('base');
  expect(doll).toBeVisible();
});

it('stays hidden until the base and everything she wears have loaded', () => {
  const { doll, load } = setup({ ...naked, dress: 'winter-coat', hat: 'santa-hat' });
  expect(doll).not.toBeVisible();
  load('base');
  load('winter-coat');
  expect(doll).not.toBeVisible();
  load('santa-hat');
  expect(doll).toBeVisible();
});

it('keeps the old item until the new one has loaded', () => {
  const { image, wear, load, doll } = setup({ ...naked, dress: 'winter-coat' });
  load('base');
  load('winter-coat');

  wear({ ...naked, dress: 'party-dress' });
  expect(doll).toBeVisible();
  expect(image('winter-coat')).toBeVisible();
  expect(image('party-dress')).not.toBeVisible();

  load('party-dress');
  expect(image('party-dress')).toBeVisible();
  expect(image('winter-coat')).not.toBeInTheDocument();
});

it('keeps the old item when the new file fails to load', () => {
  const { image, wear, load, fail, doll } = setup({ ...naked, dress: 'winter-coat' });
  load('base');
  load('winter-coat');
  wear({ ...naked, dress: 'party-dress' });
  fail('party-dress');
  expect(doll).toBeVisible();
  expect(image('winter-coat')).toBeVisible();
  expect(image('party-dress')).not.toBeInTheDocument();
});

it('stays hidden while the base is missing, however late or broken, and appears when it loads', () => {
  const { doll, load, fail, clothes } = setup({ ...naked, hat: 'santa-hat' });
  load('santa-hat');
  expect(doll).not.toBeVisible();
  act(() => vi.advanceTimersByTime(10_000));
  expect(doll).not.toBeVisible();
  fail('base');
  expect(doll).not.toBeVisible();
  expect(clothes()).toHaveLength(1);
  act(() => void window.dispatchEvent(new Event('online')));
  load('base');
  expect(doll).toBeVisible();
});

it('takes an item off at once, and waits again when it is put back on', () => {
  const { image, wear, load } = setup({ ...naked, hat: 'crown' });
  load('base');
  load('crown');
  wear(naked);
  expect(image('crown')).not.toBeInTheDocument();
  wear({ ...naked, hat: 'santa-hat' });
  expect(image('crown')).not.toBeInTheDocument();
  expect(image('santa-hat')).not.toBeVisible();
});

it('strikes a pose without loading anything again', () => {
  const ui = (pose: 'idle' | 'wear') => <svg><SceneDoll character={{ ...naked, hat: 'crown' }} pose={pose} /></svg>;
  const view = render(ui('idle'));
  const images = [...view.container.querySelectorAll('image')];
  view.rerender(ui('wear'));
  expect(view.getByTestId('scene-doll').getAttribute('class')).toContain('wear');
  expect([...view.container.querySelectorAll('image')]).toEqual(images);
});

it('appears without an item whose file fails to load', () => {
  const { doll, load, fail } = setup({ ...naked, hat: 'santa-hat' });
  load('base');
  fail('santa-hat');
  expect(doll).toBeVisible();
});

it('does not wait forever for a file that never answers, and adds it when it arrives', () => {
  const { doll, load, image } = setup({ ...naked, hat: 'santa-hat' });
  load('base');
  act(() => vi.advanceTimersByTime(10_000));
  expect(doll).toBeVisible();
  expect(image('santa-hat')).not.toBeVisible();
  load('santa-hat');
  expect(image('santa-hat')).toBeVisible();
});

describe('blinking', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('closes the eyes briefly every 3 to 6 seconds', () => {
    const { image, load } = setup(naked);
    load('base');
    expect(image('eyes-closed')).not.toBeVisible();
    let blinks = 0;
    let closed = false;
    for (let t = 0; t < 12_500; t += 50) {
      act(() => vi.advanceTimersByTime(50));
      const now = image('eyes-closed')!.style.visibility !== 'hidden';
      if (now && !closed) blinks++;
      closed = now;
    }
    expect(blinks).toBeGreaterThanOrEqual(2);
    expect(blinks).toBeLessThanOrEqual(4);
  });

  it('does not blink under reduced motion', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') }));
    const { image, load } = setup(naked);
    load('base');
    for (let t = 0; t < 12_500; t += 50) {
      act(() => vi.advanceTimersByTime(50));
      expect(image('eyes-closed')).not.toBeVisible();
    }
  });
});
