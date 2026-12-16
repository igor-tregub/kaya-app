import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, vi } from 'vitest';
import { decodePaint, encodePaint, PAINT_PIXELS } from '../../../shared/paint';
import { stubNoCanvas } from './canvasStub';
import { colorsIn } from './painting';
import { PaintStudio, type PaintStudioProps } from './PaintStudio';

beforeEach(() => {
  stubNoCanvas();
  // The ball is 200 px wide, its middle at (100, 100).
  vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 200));
});
afterEach(() => vi.restoreAllMocks());

function open(item: PaintStudioProps['item'] = { pattern: 'bands', paint: null }) {
  const onDone = vi.fn<PaintStudioProps['onDone']>();
  const onClose = vi.fn();
  render(<PaintStudio item={item} onDone={onDone} onClose={onClose} />);
  const area = screen.getByTestId('paint-area');
  const send = (type: string, x: number, y: number, more: PointerEventInit = {}) =>
    act(() => void fireEvent(area, new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1, isPrimary: true, pointerType: 'touch', ...more })));
  return {
    onDone,
    onClose,
    send,
    stroke(...points: [number, number][]) {
      send('pointerdown', ...points[0]!);
      for (const p of points.slice(1)) send('pointermove', ...p);
      send('pointerup', ...points.at(-1)!);
    },
    press: (name: string) => userEvent.click(screen.getByRole('button', { name })),
    paint: (name: string) => userEvent.click(screen.getByRole('radio', { name })),
    result: () => {
      const paint = onDone.mock.calls[0]![0];
      return paint && decodePaint(paint, 3)!.map((layer) => new Set(layer).size > 1);
    },
  };
}

it('colours follow the finger and stay in the part where it began', async () => {
  const studio = open();
  await studio.paint('red');
  studio.stroke([100, 20], [100, 180], [20, 100], [180, 100]);
  await studio.press('Done');
  expect(studio.result()).toEqual([true, false, false]);
});

it('a second finger paints nothing', async () => {
  const studio = open();
  studio.send('pointerdown', 100, 20);
  studio.send('pointerdown', 100, 115, { pointerId: 2, isPrimary: false });
  studio.send('pointermove', 120, 115, { pointerId: 2, isPrimary: false });
  studio.send('pointerup', 120, 115, { pointerId: 2, isPrimary: false });
  studio.send('pointerup', 100, 20);
  await studio.press('Done');
  expect(studio.result()).toEqual([true, false, false]);
});

it('Undo takes back one stroke, Wash all of them, and Undo brings them back', async () => {
  const studio = open();
  const undo = screen.getByRole('button', { name: 'Undo' });
  expect(undo).toBeDisabled();
  studio.stroke([100, 20], [110, 20]);
  studio.stroke([100, 115], [110, 115]);
  await studio.press('Undo');
  await studio.press('Wash');
  expect(screen.getByRole('button', { name: 'Wash' })).toBeDisabled();
  await studio.press('Undo');
  await studio.press('Done');
  expect(studio.result()).toEqual([true, false, false]);
});

it('all white is no painting', async () => {
  const studio = open();
  studio.stroke([100, 20], [110, 20]);
  await studio.press('Wash');
  await studio.press('Done');
  expect(studio.onDone).toHaveBeenCalledExactlyOnceWith(null);
});

it('goes on with the painting of a bubble from the tree', async () => {
  const layer = (c: number) => new Uint8Array(PAINT_PIXELS).fill(c);
  const studio = open({ pattern: 'bands', paint: encodePaint([layer(1), layer(5), layer(5)]) });
  await studio.paint('blue');
  await studio.press('Fill the ball');
  await studio.press('Done');
  expect(colorsIn('bands', studio.onDone.mock.calls[0]![0])).toEqual(['blue', 'green']);
});

it('closes at once without strokes; with them ✕ and Escape ask first', async () => {
  const studio = open();
  await studio.press('Close');
  expect(studio.onClose).toHaveBeenCalledTimes(1);

  studio.stroke([100, 20], [110, 20]);
  await userEvent.keyboard('{Escape}');
  expect(studio.onClose).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('dialog', { name: 'Throw this bubble away?' })).toBeInTheDocument();
  await studio.press('Keep painting');
  await userEvent.keyboard('{Escape}');
  await studio.press('Throw away');
  expect(studio.onClose).toHaveBeenCalledTimes(2);
});

it('the touch taken away by the system ends the stroke and keeps it', async () => {
  const studio = open();
  studio.send('pointerdown', 100, 20);
  studio.send('pointercancel', 100, 20);
  studio.send('pointermove', 100, 180);
  expect(screen.getByRole('button', { name: 'Undo' })).toBeEnabled();
  studio.stroke([100, 115], [105, 115]);
  await studio.press('Done');
  expect(studio.result()).toEqual([true, false, true]);
});

it('asks also while the first stroke is still being made', async () => {
  const studio = open();
  studio.send('pointerdown', 100, 20);
  await userEvent.keyboard('{Escape}');
  expect(studio.onClose).not.toHaveBeenCalled();
  expect(screen.getByRole('dialog', { name: 'Throw this bubble away?' })).toBeInTheDocument();
});
