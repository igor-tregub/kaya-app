import { type RefObject, useLayoutEffect, useState } from 'react';
import type { OverlayEdges } from './sceneFit';

/** Follows the lower edges of the goal sign and the activities card as their content or the screen changes. */
export function useOverlayEdges(
  signRef: RefObject<HTMLElement | null>,
  cardRef: RefObject<HTMLElement | null>,
): OverlayEdges {
  const [edges, setEdges] = useState<OverlayEdges>({ sign: 0, card: 0 });

  useLayoutEffect(() => {
    const sign = signRef.current;
    const card = cardRef.current;
    if (!sign || !card) return;
    const measure = () => {
      const next = { sign: sign.getBoundingClientRect().bottom, card: card.getBoundingClientRect().bottom };
      setEdges((before) => (before.sign === next.sign && before.card === next.card ? before : next));
    };
    measure();
    window.addEventListener('resize', measure);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(sign);
    observer?.observe(card);
    return () => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, [signRef, cardRef]);

  return edges;
}
