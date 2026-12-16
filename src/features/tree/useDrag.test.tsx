import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { useDrag } from './useDrag';

function setup() {
  const on = { onTap: vi.fn(), onMove: vi.fn(), onDrop: vi.fn(), onCancel: vi.fn() };
  function Thing() {
    const grab = useDrag<string>(on);
    return <button onPointerDown={(e) => grab(e, 'bell')}>bell</button>;
  }
  const view = render(<Thing />);
  const button = screen.getByRole('button');
  const send = (type: string, x: number, y: number, more = {}, target: Element | Window = button) =>
    fireEvent(target as Element, new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1, isPrimary: true, pointerType: 'touch', ...more }));
  return { on, send, view };
}
const at = (x: number, y: number) => ({ x, y, touch: true });

it('a press that hardly moves is a tap', () => {
  const { on, send } = setup();
  send('pointerdown', 10, 10);
  send('pointermove', 15, 14);
  send('pointerup', 15, 14);
  expect(on.onTap).toHaveBeenCalledExactlyOnceWith('bell', at(15, 14));
  expect(on.onMove).not.toHaveBeenCalled();
  expect(on.onDrop).not.toHaveBeenCalled();
});

it('a longer way is a drag', () => {
  const { on, send } = setup();
  send('pointerdown', 10, 10);
  send('pointermove', 30, 10);
  send('pointerup', 60, 20);
  expect(on.onMove).toHaveBeenCalledExactlyOnceWith('bell', at(30, 10));
  expect(on.onDrop).toHaveBeenCalledExactlyOnceWith('bell', at(60, 20));
  expect(on.onTap).not.toHaveBeenCalled();
});

it.each(['pointercancel', 'lostpointercapture'])('%s ends the drag without a drop, once', (type) => {
  const { on, send } = setup();
  send('pointerdown', 10, 10);
  send('pointermove', 30, 10);
  send(type, 30, 10);
  send('pointerup', 30, 10);
  expect(on.onCancel).toHaveBeenCalledExactlyOnceWith('bell');
  expect(on.onDrop).not.toHaveBeenCalled();
});

it('a second finger neither starts nor moves nor ends anything', () => {
  const { on, send } = setup();
  send('pointerdown', 10, 10);
  send('pointermove', 30, 10);
  for (const type of ['pointerdown', 'pointermove', 'pointerup']) send(type, 200, 200, { pointerId: 2, isPrimary: false });
  expect(on.onMove).toHaveBeenCalledTimes(1);
  send('pointerup', 40, 10);
  expect(on.onDrop).toHaveBeenCalledExactlyOnceWith('bell', at(40, 10));
});

it('goes on when the element under the finger is gone, and stops with the screen', () => {
  const { on, send, view } = setup();
  send('pointerdown', 10, 10);
  send('pointermove', 30, 10, {}, window);
  expect(on.onMove).toHaveBeenCalledTimes(1);
  view.unmount();
  send('pointerup', 30, 10, {}, window);
  expect(on.onDrop).not.toHaveBeenCalled();
});
