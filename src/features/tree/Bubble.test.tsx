import { render } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { encodePaint, PAINT_PIXELS } from '../../../shared/paint';
import { Bubble, type BubbleProps } from './Bubble';
import { stubCanvas, stubNoCanvas } from './canvasStub';

const paint = (...colors: number[]) => encodePaint(colors.map((c) => new Uint8Array(PAINT_PIXELS).fill(c)));
const bubble = (props: Partial<BubbleProps> = {}) => <Bubble size="large" pattern="dots" paint={null} gloss="g" {...props} />;
const show = (...bubbles: React.ReactNode[]) => {
  const { container } = render(<svg>{bubbles.map((b, i) => <g key={i}>{b}</g>)}</svg>);
  return {
    pictures: [...container.querySelectorAll('image')].map((i) => i.getAttribute('href')),
    shapes: container.querySelectorAll('polygon').length,
    clips: [...container.querySelectorAll('clipPath')].map((c) => c.id),
  };
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('is white with its pale pattern until it is painted', () => {
  expect(show(bubble())).toMatchObject({ pictures: [], shapes: 9 });
});

it('shows its painting, and draws the same painting only once', () => {
  const made = stubCanvas();
  const { pictures, shapes } = show(bubble({ paint: paint(1, 2) }), bubble({ paint: paint(1, 2), size: 'small' }), bubble({ paint: paint(2, 1) }));
  expect(pictures).toHaveLength(3);
  expect(pictures[0]).toBe(pictures[1]);
  expect(pictures[2]).not.toBe(pictures[0]);
  expect(made).toHaveBeenCalledTimes(2);
  expect(shapes).toBe(0);
});

it('shows a broken painting, or one that cannot be drawn, as unpainted', () => {
  stubCanvas();
  expect(show(bubble({ paint: 'broken' }))).toMatchObject({ pictures: [], shapes: 9 });
  vi.restoreAllMocks();
  stubNoCanvas();
  expect(show(bubble({ paint: paint(3, 4) }))).toMatchObject({ pictures: [], shapes: 9 });
});

it('never shares a clip path between two bubbles', () => {
  const { clips } = show(bubble(), bubble(), bubble({ pattern: 'stars' }));
  expect(new Set(clips).size).toBe(3);
});
