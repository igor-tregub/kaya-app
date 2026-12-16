import { type PointerEvent as ReactPointerEvent, useEffect, useRef } from 'react';

/** Less movement than this is a tap. */
const TAP_SLOP_PX = 8;

export type DragPoint = { x: number; y: number; touch: boolean };

export interface DragHandlers<T> {
  onTap(what: T, at: DragPoint): void;
  /** The first time it is called for a drag, the item leaves its place. */
  onMove(what: T, at: DragPoint): void;
  onDrop(what: T, at: DragPoint): void;
  /** The system took the touch away in the middle of a drag: nothing is dropped. */
  onCancel(what: T): void;
}

/**
 * One finger drags one thing. Returns the function for `onPointerDown`. Once a press has begun, the window is listened
 * to, so the drag goes on (and ends) even when the element it began on is gone. A second finger changes nothing.
 */
export function useDrag<T>(handlers: DragHandlers<T>) {
  const latest = useRef(handlers);
  latest.current = handlers;
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  return (event: ReactPointerEvent<Element>, what: T) => {
    if (stop.current || !event.isPrimary || event.button !== 0) return;
    const { pointerId, clientX, clientY } = event;
    const touch = event.pointerType !== 'mouse';
    let moved = false;
    const at = (e: PointerEvent): DragPoint => ({ x: e.clientX, y: e.clientY, touch });

    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      if (!moved && Math.hypot(e.clientX - clientX, e.clientY - clientY) < TAP_SLOP_PX) return;
      moved = true;
      latest.current.onMove(what, at(e));
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      stop.current?.();
      if (moved) latest.current.onDrop(what, at(e));
      else latest.current.onTap(what, at(e));
    };
    const cancel = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      stop.current?.();
      if (moved) latest.current.onCancel(what);
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('lostpointercapture', cancel);
    stop.current = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('lostpointercapture', cancel);
      stop.current = null;
    };
    event.currentTarget.setPointerCapture?.(pointerId);
  };
}
