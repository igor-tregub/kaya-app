import { type RefObject, useLayoutEffect, useState } from 'react';
import type { OverlayEdges } from './sceneFit';

/**
 * Follows the lower edges of what hangs over the tree (the plank under the goal sign) and of the
 * activities card, as their content or the screen changes.
 */
export function useOverlayEdges(
  signRef: RefObject<HTMLElement | null>,
  plankRef: RefObject<HTMLElement | null>,
  cardRef: RefObject<HTMLElement | null>,
): OverlayEdges {
  const [edges, setEdges] = useState<OverlayEdges>({ sign: 0, card: 0 });

  useLayoutEffect(() => {
    const sign = signRef.current;
    const plank = plankRef.current;
    const card = cardRef.current;
    if (!sign || !plank || !card) return;
    const measure = () => {
      const next = { sign: plank.getBoundingClientRect().bottom, card: card.getBoundingClientRect().bottom };
      setEdges((before) => (before.sign === next.sign && before.card === next.card ? before : next));
    };
    measure();
    window.addEventListener('resize', measure);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    // A growing sign moves the plank without resizing it.
    observer?.observe(sign);
    observer?.observe(plank);
    observer?.observe(card);
    return () => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, [signRef, plankRef, cardRef]);

  return edges;
}
