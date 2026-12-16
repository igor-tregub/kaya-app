import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { HangingItem } from '../../../shared/tree';
import type { Point } from '../../art/manifest';
import { describeItem } from './describeItem';
import styles from './PlacedItemMenu.module.css';

export interface PlacedItemMenuProps {
  item: HangingItem;
  /** The item's hook on the screen. */
  at: Point;
  onPaint: () => void;
  onResize: () => void;
  onRemove: () => void;
  onClose: () => void;
}

const GAP = 10;
const EDGE = 8;

/** What can be done with an item on the tree; hangs above it, inside the screen. */
export function PlacedItemMenu({ item, at, onPaint, onResize, onRemove, onClose }: PlacedItemMenuProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    const { offsetWidth: width, offsetHeight: height } = ref.current!;
    setPlace({
      left: Math.max(EDGE, Math.min(window.innerWidth - width - EDGE, at.x - width / 2)),
      top: Math.max(EDGE, at.y - height - GAP),
    });
  }, [at.x, at.y]);

  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement;
    ref.current?.querySelector('button')?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => event.key === 'Escape' && close.current();
    const onPointerDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) close.current();
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown, true);
      if (before instanceof SVGElement && before.isConnected) before.focus({ preventScroll: true });
    };
  }, []);

  return (
    <div ref={ref} className={styles.menu} style={place ?? undefined} role="group" aria-label={describeItem(item)}>
      {item.kind === 'bubble' && (
        <button type="button" onClick={onPaint}>
          <span aria-hidden="true">🎨</span> Paint
        </button>
      )}
      <button type="button" onClick={onResize}>
        <span aria-hidden="true">{item.size === 'large' ? '➖' : '➕'}</span> {item.size === 'large' ? 'Smaller' : 'Bigger'}
      </button>
      <button type="button" onClick={onRemove}>
        <span aria-hidden="true">🗑️</span> Remove
      </button>
    </div>
  );
}
