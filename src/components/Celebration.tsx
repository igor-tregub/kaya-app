import { useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ornamentPalette } from '../../design-system/tokens/tokens';
import { prefersReducedMotion } from '../lib/motion';
import { Button } from './Button';
import styles from './Celebration.module.css';
import { useModal } from './useModal';

export interface CelebrationProps {
  open: boolean;
  title: string;
  emoji: string;
  onClose: () => void;
}

const PIECES = 28;

export function Celebration({ open, title, emoji, onClose }: CelebrationProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useModal(open, panelRef, onClose, { focusFirst: true });

  if (!open) return null;

  // Reduced motion: the same text on a static card, no confetti.
  const confetti = !prefersReducedMotion();

  return createPortal(
    <div className={styles.overlay} data-testid="celebration-overlay" onClick={onClose}>
      {confetti &&
        Array.from({ length: PIECES }, (_, i) => (
          <span
            key={i}
            data-confetti
            aria-hidden="true"
            className={styles.confetti}
            style={{
              left: `${(i * 37 + 11) % 100}%`,
              animationDelay: `${(i * 83) % 500}ms`,
              background: ornamentPalette[i % ornamentPalette.length].hex,
              // White and silver pieces would vanish on a light card; the outline keeps them visible.
              boxShadow: '0 0 0 1px var(--color-border-strong)',
            }}
          />
        ))}
      {/* The scroller is separate from the overlay so falling confetti never creates scrollable overflow. */}
      <div className={styles.scroller}>
        <div
          ref={panelRef}
          className={styles.card}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
        >
          <span className={styles.emoji} aria-hidden="true">
            {emoji}
          </span>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          {/* No onClick: the tap bubbles to the overlay, which closes (once) for a tap anywhere. */}
          <Button>
            Continue <span aria-hidden="true">▶</span>
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
